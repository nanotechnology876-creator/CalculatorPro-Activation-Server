const http = require("http");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "GET" && req.url === "/") {
    res.end(JSON.stringify({
      status: "online",
      message: "Calculator Pro Activation Server"
    }));
    return;
  }

  if (req.method === "POST" && req.url === "/activate") {
    let body = "";

    req.on("data", chunk => body += chunk);

    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        const key = String(data.key || "").trim();

        const keys = (process.env.ACTIVATION_KEYS || "")
          .split(",")
          .map(k => k.trim())
          .filter(Boolean);

        const valid = keys.includes(key);

        res.statusCode = valid ? 200 : 403;
        res.end(JSON.stringify({
          success: valid,
          message: valid ? "تم تفعيل التطبيق" : "كود التفعيل غير صحيح"
        }));
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({
          success: false,
          message: "طلب غير صالح"
        }));
      }
    });

    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Not Found" }));
});

server.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
