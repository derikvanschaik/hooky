export default function basicauth(req, res) {
  const auth = req.headers["authorization"];
  let isAuthenticated = false;

  if (auth && auth.startsWith("Basic")) {
    const authValue = auth.slice("Basic ".length);
    const [user, pass] = Buffer.from(authValue, "base64")
      .toString("utf8")
      .split(":");

    if (user === "admin" && pass === "password") {
      isAuthenticated = true;
    }
  }

  if (!isAuthenticated) {
    res.statusCode = 401;
    res.setHeader("WWW-Authenticate", "Basic");
    res.end();
  }
  return isAuthenticated;
}
