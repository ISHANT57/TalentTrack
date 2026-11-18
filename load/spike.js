import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "10s", target: 10 },
    { duration: "10s", target: 200 },
    { duration: "20s", target: 200 },
    { duration: "10s", target: 10 },
    { duration: "10s", target: 0 },
  ],
  // thresholds: {
  //   http_req_duration: ["p(95)<500"],
  //   http_req_failed: ["rate<0.01"],
  // },
};

export function setup() {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: "admin@northwind.test", password: "password123" }),
    { headers: { "content-type": "application/json" } },
  );
  check(res, { "login succeeded": (r) => r.status === 200 });
  return { token: res.json("token") };
}

export default function (data) {
  const headers = { authorization: `Bearer ${data.token}` };

  const screening = http.get(
    `${BASE_URL}/api/applications?stage=screening&limit=50`,
    { headers },
  );
  check(screening, { "screening 200": (r) => r.status === 200 });

  const withInterviews = http.get(
    `${BASE_URL}/api/applications?include=interviews&limit=50`,
    { headers },
  );
  check(withInterviews, { "include=interviews 200": (r) => r.status === 200 });
}
