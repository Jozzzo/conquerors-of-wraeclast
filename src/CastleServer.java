import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

/**
 * Conquerors of Wraeclast castle viewer.
 *
 * Proxies the GGG endgame-castles API (it sends no CORS headers, so a browser cannot call it directly),
 * polls it in the background and records every ownership / flag change it sees into data/,
 * and serves the web UI from web/.
 *
 * Run from the project root:  java src/CastleServer.java [port]
 * Collector (GitHub Actions):  java src/CastleServer.java --collect <dataDir>
 */
public class CastleServer {
    static final String API = "https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast";
    static final int POLL_SECONDS = 150; // upstream sends Cache-Control: max-age=140

    static Path WEB, DATA, SNAPSHOTS, EVENTS_FILE, TIMELINE_FILE, UPSTREAM_FILE;
    static final int EXPORT_EVENTS = 3000;      // newest events kept in events.json for the page

    static final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    static final Object lock = new Object();
    static String latestRaw;                  // raw upstream JSON of the latest snapshot
    static Map<String, Object> latest;        // parsed latest snapshot
    static long fetchedAt;                    // epoch millis of the last successful fetch
    static String lastError;
    static final List<Object> events = new ArrayList<>();   // oldest first
    static final List<Object> timeline = new ArrayList<>(); // oldest first

    static void initData(Path dir) throws IOException {
        DATA = dir.toAbsolutePath();
        SNAPSHOTS = DATA.resolve("snapshots");
        EVENTS_FILE = DATA.resolve("events.jsonl");
        TIMELINE_FILE = DATA.resolve("timeline.jsonl");
        UPSTREAM_FILE = DATA.resolve("upstream.json");
        Files.createDirectories(SNAPSHOTS);
    }

    public static void main(String[] args) throws Exception {
        // Collector mode (GitHub Actions): fetch once, record changes, write static JSON, exit.
        if (args.length > 0 && args[0].equals("--collect")) {
            initData(Paths.get(args.length > 1 ? args[1] : "data"));
            loadHistory();
            boolean changed = poll();
            if (lastError != null) { System.err.println(lastError); System.exit(1); }
            System.out.println(changed ? "CHANGED" : "UNCHANGED");
            return;
        }
        Path root = Paths.get("").toAbsolutePath();
        WEB = root.resolve("web");
        initData(root.resolve("data"));
        if (!Files.isDirectory(WEB)) {
            System.err.println("web/ folder not found in " + root + " - run this from the project root.");
            System.exit(1);
        }
        loadHistory();

        int port = args.length > 0 ? Integer.parseInt(args[0]) : 8080;
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/api/castles", CastleServer::handleCastles);
        server.createContext("/api/events", ex -> {
            String body;
            synchronized (lock) {
                List<Object> copy = new ArrayList<>(events);
                Collections.reverse(copy);
                body = Json.write(copy);
            }
            send(ex, 200, "application/json", body);
        });
        server.createContext("/api/timeline", ex -> {
            String body;
            synchronized (lock) { body = Json.write(timeline); }
            send(ex, 200, "application/json", body);
        });
        server.createContext("/api/refresh", ex -> { poll(); handleCastles(ex); });
        server.createContext("/", CastleServer::handleStatic);
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.start();

        ScheduledExecutorService poller = Executors.newSingleThreadScheduledExecutor();
        poller.scheduleWithFixedDelay(CastleServer::poll, 0, POLL_SECONDS, TimeUnit.SECONDS);

        System.out.println("Castle viewer running at http://localhost:" + port + "/");
        System.out.println("History is saved in " + DATA);
    }

    // ---------------------------------------------------------------- polling

    /** Fetches GGG once; returns true when a new snapshot was recorded. */
    static boolean poll() {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(API))
                    .timeout(Duration.ofSeconds(30))
                    .header("User-Agent", "castle-viewer/1.0")
                    .header("Accept", "application/json")
                    .GET().build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() != 200) throw new IOException("upstream HTTP " + resp.statusCode());
            String body = resp.body();
            @SuppressWarnings("unchecked")
            Map<String, Object> parsed = (Map<String, Object>) Json.parse(body);
            String update = lastUpdate(parsed);

            synchronized (lock) {
                fetchedAt = System.currentTimeMillis();
                lastError = null;
                String current = latest != null ? lastUpdate(latest) : null;
                if (Objects.equals(update, current)) return false; // nothing new
                // CDN edges sometimes serve an older copy; never step back in time (ISO-8601 UTC compares as text)
                if (update != null && current != null && update.compareTo(current) < 0) {
                    System.out.println(Instant.now() + "  ignored stale copy " + update + " (have " + current + ")");
                    return false;
                }
                if (latest != null) diff(latest, parsed, update);
                latest = parsed;
                latestRaw = body;
                Map<String, Object> point = timelinePoint(parsed, update);
                timeline.add(point);
                appendLine(TIMELINE_FILE, Json.write(point));
                Files.writeString(UPSTREAM_FILE, body, StandardCharsets.UTF_8);
                // one full snapshot per day is kept for the record; changes in between are in events.jsonl
                String day = (update != null ? update : Instant.now().toString()).substring(0, 10);
                Path daily = SNAPSHOTS.resolve(day + ".json");
                if (!Files.exists(daily)) Files.writeString(daily, body, StandardCharsets.UTF_8);
                writeExports();
            }
            System.out.println(Instant.now() + "  new data, last_update=" + update);
            return true;
        } catch (Exception e) {
            synchronized (lock) { lastError = e.toString(); }
            System.err.println(Instant.now() + "  poll failed: " + e);
            return false;
        }
    }

    @SuppressWarnings("unchecked")
    static String lastUpdate(Map<String, Object> d) {
        Object meta = d.get("meta");
        return meta instanceof Map ? (String) ((Map<String, Object>) meta).get("last_update") : null;
    }

    @SuppressWarnings("unchecked")
    static Map<Long, Map<String, Object>> byIndex(Map<String, Object> d) {
        Map<Long, Map<String, Object>> m = new LinkedHashMap<>();
        Object data = d.get("data");
        if (data instanceof List) for (Object o : (List<Object>) data) {
            Map<String, Object> c = (Map<String, Object>) o;
            m.put(((Number) c.get("index")).longValue(), c);
        }
        return m;
    }

    static void diff(Map<String, Object> oldD, Map<String, Object> newD, String update) throws IOException {
        Map<Long, Map<String, Object>> a = byIndex(oldD), b = byIndex(newD);
        List<Map<String, Object>> found = new ArrayList<>();
        for (var e : b.entrySet()) {
            Map<String, Object> n = e.getValue(), o = a.get(e.getKey());
            if (o == null) {
                found.add(event("appeared", update, n, null));
                continue;
            }
            boolean owner = !Objects.equals(o.get("faction"), n.get("faction"))
                    || !Objects.equals(o.get("account"), n.get("account"))
                    || !Objects.equals(o.get("captured"), n.get("captured"));
            if (owner) found.add(event("capture", update, n, o));
            String of = Json.write(o.get("flags")), nf = Json.write(n.get("flags"));
            if (!of.equals(nf)) found.add(event("flags", update, n, o));
        }
        for (var e : a.entrySet()) if (!b.containsKey(e.getKey())) found.add(event("disappeared", update, e.getValue(), null));
        for (Map<String, Object> ev : found) {
            events.add(ev);
            appendLine(EVENTS_FILE, Json.write(ev));
        }
    }

    static Map<String, Object> event(String type, String update, Map<String, Object> now, Map<String, Object> before) {
        Map<String, Object> ev = new LinkedHashMap<>();
        ev.put("type", type);
        ev.put("detected", update);
        ev.put("index", now.get("index"));
        ev.put("block_x", now.get("block_x"));
        ev.put("block_y", now.get("block_y"));
        ev.put("captured", now.get("captured"));
        ev.put("faction", now.get("faction"));
        ev.put("account", now.get("account"));
        ev.put("commanders", now.get("commanders"));
        ev.put("relative_strength", now.get("relative_strength"));
        ev.put("flags", now.get("flags"));
        if (before != null) {
            ev.put("prev_faction", before.get("faction"));
            ev.put("prev_account", before.get("account"));
            ev.put("prev_captured", before.get("captured"));
            ev.put("prev_commanders", before.get("commanders"));
            ev.put("prev_flags", before.get("flags"));
        }
        return ev;
    }

    static Map<String, Object> timelinePoint(Map<String, Object> d, String update) {
        Map<String, Map<String, Object>> f = new TreeMap<>();
        for (Map<String, Object> c : byIndex(d).values()) {
            String name = String.valueOf(c.get("faction"));
            Map<String, Object> s = f.computeIfAbsent(name, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("castles", 0L); m.put("commanders", 0L); m.put("strength", 0.0);
                return m;
            });
            s.put("castles", (Long) s.get("castles") + 1);
            s.put("commanders", (Long) s.get("commanders") + num(c.get("commanders")).longValue());
            s.put("strength", (Double) s.get("strength") + num(c.get("relative_strength")).doubleValue());
        }
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("t", update);
        p.put("factions", f);
        return p;
    }

    static Number num(Object o) { return o instanceof Number ? (Number) o : 0; }

    static void appendLine(Path file, String line) throws IOException {
        Files.writeString(file, line + "\n", StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    /** Events kept for good in events.json: ownership changes and the castle weapon. Routine status changes age out. */
    static boolean isHistory(Object event) {
        Map<?, ?> e = (Map<?, ?>) event;
        if (!"flags".equals(e.get("type"))) return true;
        for (String k : List.of("flags", "prev_flags"))
            if (e.get(k) instanceof Map<?, ?> f && (f.containsKey("Destroyed") || f.containsKey("HasWeapon"))) return true;
        return false;
    }

    /** Static files the page reads when hosted without this server (GitHub Pages). */
    static void writeExports() throws IOException {
        Files.writeString(DATA.resolve("latest.json"), statusJson(), StandardCharsets.UTF_8);
        int from = Math.max(0, events.size() - EXPORT_EVENTS);
        List<Object> ev = new ArrayList<>();
        for (Object e : events.subList(0, from)) if (isHistory(e)) ev.add(e); // the page replays the whole war
        ev.addAll(events.subList(from, events.size()));
        Collections.reverse(ev);
        Files.writeString(DATA.resolve("events.json"), Json.write(ev), StandardCharsets.UTF_8);
        Files.writeString(DATA.resolve("timeline.json"), Json.write(downsampledTimeline()), StandardCharsets.UTF_8);
    }

    /** Full resolution for the last 3 days, one point per hour before that. */
    @SuppressWarnings("unchecked")
    static List<Object> downsampledTimeline() {
        List<Object> out = new ArrayList<>();
        Instant cutoff = Instant.now().minus(Duration.ofDays(3));
        for (int i = 0; i < timeline.size(); i++) {
            String ts = (String) ((Map<String, Object>) timeline.get(i)).get("t");
            boolean last = i == timeline.size() - 1;
            boolean recent = ts == null || Instant.parse(ts).isAfter(cutoff);
            String nextTs = last ? null : (String) ((Map<String, Object>) timeline.get(i + 1)).get("t");
            boolean lastOfHour = last || ts == null || nextTs == null || !ts.substring(0, 13).equals(nextTs.substring(0, 13));
            if (recent || lastOfHour) out.add(timeline.get(i));
        }
        return out;
    }

    static String statusJson() {
        return "{\"upstream\":" + (latestRaw != null ? latestRaw : "null")
                + ",\"fetched_at\":" + (fetchedAt > 0 ? Json.write(Instant.ofEpochMilli(fetchedAt).toString()) : "null")
                + ",\"error\":" + Json.write(lastError)
                + ",\"poll_seconds\":" + POLL_SECONDS
                + ",\"events\":" + events.size() + "}";
    }

    @SuppressWarnings("unchecked")
    static void loadHistory() throws IOException {
        for (Path f : List.of(EVENTS_FILE, TIMELINE_FILE)) {
            if (!Files.exists(f)) continue;
            List<Object> target = f == EVENTS_FILE ? events : timeline;
            for (String line : Files.readAllLines(f, StandardCharsets.UTF_8)) {
                if (line.isBlank()) continue;
                try { target.add(Json.parse(line)); } catch (RuntimeException ignored) { }
            }
        }
        Path last = Files.exists(UPSTREAM_FILE) ? UPSTREAM_FILE : null;
        if (last == null) try (Stream<Path> s = Files.list(SNAPSHOTS)) {
            last = s.filter(p -> p.toString().endsWith(".json")).max(Comparator.comparing(Path::getFileName)).orElse(null);
        }
        if (last != null) {
            latestRaw = Files.readString(last, StandardCharsets.UTF_8);
            latest = (Map<String, Object>) Json.parse(latestRaw);
        }
        System.out.println("Loaded history: " + events.size() + " events, " + timeline.size() + " timeline points");
    }

    // ---------------------------------------------------------------- http

    static void handleCastles(HttpExchange ex) throws IOException {
        String body;
        synchronized (lock) { body = statusJson(); }
        send(ex, latestRaw != null ? 200 : 503, "application/json", body);
    }

    static void handleStatic(HttpExchange ex) throws IOException {
        String path = URI.create(ex.getRequestURI().getRawPath()).getPath();
        if (path.equals("/")) path = "/index.html";
        Path file = WEB.resolve(path.substring(1)).normalize();
        if (!file.startsWith(WEB) || !Files.isRegularFile(file)) {
            send(ex, 404, "text/plain", "Not found");
            return;
        }
        String name = file.getFileName().toString();
        String type = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript"
                : name.endsWith(".css") ? "text/css" : name.endsWith(".svg") ? "image/svg+xml"
                : name.endsWith(".json") ? "application/json" : "application/octet-stream";
        byte[] bytes = Files.readAllBytes(file);
        ex.getResponseHeaders().set("Content-Type", type + "; charset=utf-8");
        ex.getResponseHeaders().set("Cache-Control", "no-cache");
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    static void send(HttpExchange ex, int code, String type, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", type + "; charset=utf-8");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(code, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    // ---------------------------------------------------------------- tiny JSON

    static final class Json {
        private final String s;
        private int i;

        private Json(String s) { this.s = s; }

        static Object parse(String text) {
            Json p = new Json(text);
            p.ws();
            Object v = p.value();
            p.ws();
            if (p.i != p.s.length()) throw p.err("trailing data");
            return v;
        }

        private RuntimeException err(String m) { return new IllegalArgumentException("JSON " + m + " at " + i); }

        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }

        private Object value() {
            if (i >= s.length()) throw err("unexpected end");
            char c = s.charAt(i);
            switch (c) {
                case '{': {
                    i++;
                    Map<String, Object> m = new LinkedHashMap<>();
                    ws();
                    if (s.charAt(i) == '}') { i++; return m; }
                    while (true) {
                        ws();
                        String k = string();
                        ws();
                        if (s.charAt(i++) != ':') throw err("expected :");
                        ws();
                        m.put(k, value());
                        ws();
                        char d = s.charAt(i++);
                        if (d == '}') return m;
                        if (d != ',') throw err("expected , or }");
                    }
                }
                case '[': {
                    i++;
                    List<Object> l = new ArrayList<>();
                    ws();
                    if (s.charAt(i) == ']') { i++; return l; }
                    while (true) {
                        ws();
                        l.add(value());
                        ws();
                        char d = s.charAt(i++);
                        if (d == ']') return l;
                        if (d != ',') throw err("expected , or ]");
                    }
                }
                case '"': return string();
                case 't': i += 4; return Boolean.TRUE;
                case 'f': i += 5; return Boolean.FALSE;
                case 'n': i += 4; return null;
                default: {
                    int st = i;
                    while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
                    String n = s.substring(st, i);
                    if (n.isEmpty()) throw err("unexpected char");
                    if (n.matches("-?\\d{1,18}")) return Long.parseLong(n);
                    return Double.parseDouble(n);
                }
            }
        }

        private String string() {
            if (s.charAt(i) != '"') throw err("expected string");
            i++;
            StringBuilder b = new StringBuilder();
            while (true) {
                char c = s.charAt(i++);
                if (c == '"') return b.toString();
                if (c != '\\') { b.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case 'n': b.append('\n'); break;
                    case 't': b.append('\t'); break;
                    case 'r': b.append('\r'); break;
                    case 'b': b.append('\b'); break;
                    case 'f': b.append('\f'); break;
                    case 'u': b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                    default: b.append(e);
                }
            }
        }

        @SuppressWarnings("unchecked")
        static String write(Object v) {
            StringBuilder b = new StringBuilder();
            write(v, b);
            return b.toString();
        }

        @SuppressWarnings("unchecked")
        private static void write(Object v, StringBuilder b) {
            if (v == null) b.append("null");
            else if (v instanceof String) {
                String str = (String) v;
                b.append('"');
                for (int k = 0; k < str.length(); k++) {
                    char c = str.charAt(k);
                    switch (c) {
                        case '"': b.append("\\\""); break;
                        case '\\': b.append("\\\\"); break;
                        case '\n': b.append("\\n"); break;
                        case '\r': b.append("\\r"); break;
                        case '\t': b.append("\\t"); break;
                        default:
                            if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                            else b.append(c);
                    }
                }
                b.append('"');
            } else if (v instanceof Map) {
                b.append('{');
                boolean first = true;
                for (var e : ((Map<String, Object>) v).entrySet()) {
                    if (!first) b.append(',');
                    first = false;
                    write(e.getKey(), b);
                    b.append(':');
                    write(e.getValue(), b);
                }
                b.append('}');
            } else if (v instanceof List) {
                b.append('[');
                boolean first = true;
                for (Object o : (List<Object>) v) {
                    if (!first) b.append(',');
                    first = false;
                    write(o, b);
                }
                b.append(']');
            } else if (v instanceof Double) {
                double d = (Double) v;
                b.append(Double.isFinite(d) ? (d == Math.rint(d) && Math.abs(d) < 1e15 ? String.valueOf((long) d) : String.valueOf(d)) : "null");
            } else b.append(v);
        }
    }
}
