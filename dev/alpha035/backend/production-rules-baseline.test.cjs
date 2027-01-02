/* Real production rules, local emulators and synthetic accounts only. */
const assert = require("node:assert/strict");

const project = "demo-rpb-production-rules";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const databaseHost = process.env.FIREBASE_DATABASE_EMULATOR_HOST;

if (authHost !== "127.0.0.1:9099" || databaseHost !== "127.0.0.1:9000") {
  throw new Error("Production rules compatibility test must run only against local emulators.");
}

async function signUp(label) {
  const response = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: label + "-" + Date.now() + "@example.invalid",
        password: "TestOnly-12345",
        returnSecureToken: true
      })
    }
  );
  const payload = await response.json();
  assert.equal(response.status, 200, JSON.stringify(payload));
  return payload;
}

function databaseUrl(path, token) {
  return "http://127.0.0.1:9000/" + path + ".json?ns=" +
    encodeURIComponent(project + "-default-rtdb") + "&auth=" + encodeURIComponent(token);
}

async function request(path, token, method = "GET", value) {
  return fetch(databaseUrl(path, token), {
    method,
    headers: method === "GET" ? {} : { "content-type": "application/json" },
    ...(method === "GET" ? {} : { body: JSON.stringify(value) })
  });
}

async function expectDenied(response, label) {
  const body = await response.text();
  assert.ok([401, 403].includes(response.status), label + " unexpectedly returned " +
    response.status + ": " + body);
}

async function expectValidationRejected(response, label) {
  const body = await response.text();
  assert.ok([400, 401, 403].includes(response.status), label + " unexpectedly returned " +
    response.status + ": " + body);
}

async function run() {
  const [owner, other] = await Promise.all([signUp("owner"), signUp("other")]);
  const profile = {
    name: "Rules Test",
    char: "ruby",
    chartVersion: 5,
    coins: 150,
    tickets: 0,
    matches: 0,
    wins: 0
  };
  const timestamp = { ".sv": "timestamp" };
  const initial = { profile, updatedAt: timestamp };
  const path = "users/" + owner.localId;
  const personal = path + "/personal";
  for (const invalid of [
    { ...initial, updatedAt: Date.now() + 0.5 },
    { ...initial, profile: { ...profile, tickets: 1 } },
    { ...initial, profile: { ...profile, coins: 999999 } }
  ]) {
    await expectValidationRejected(await request(path, owner.idToken, "PUT", invalid),
      "Invalid initial balance or timestamp");
  }

  const created = await request("users/" + owner.localId, owner.idToken, "PUT", initial);
  assert.equal(created.status, 200, await created.text());

  const ownRead = await request("users/" + owner.localId, owner.idToken);
  assert.equal(ownRead.status, 200);
  assert.deepEqual((await ownRead.json()).profile, profile);

  await expectDenied(
    await request("users/" + owner.localId, other.idToken),
    "Reading another user's private profile"
  );
  await expectDenied(
    await request("users/" + owner.localId, other.idToken, "PUT", initial),
    "Writing another user's profile"
  );
  await expectDenied(
    await request("codes/rules-smoke-test", owner.idToken, "PUT", { enabled: true }),
    "Client write to protected redemption codes"
  );

  const next = { profile: { ...profile, coins: 151 }, rev: 1, lastPlay: 0, at: timestamp };
  const accepted = await request(personal, owner.idToken, "PUT", next);
  assert.equal(accepted.status, 200, await accepted.text());
  const revision = { ...next, rev: 2 };
  await expectDenied(await request(personal, other.idToken, "PUT", revision), "Foreign save");
  await expectDenied(await request(personal, other.idToken), "Foreign read");
  for (const field of ["coins", "tickets", "matches", "wins"]) {
    const invalid = {
      ...revision, profile: { ...next.profile, [field]: next.profile[field] + 0.5 }
    };
    await expectValidationRejected(await request(personal, owner.idToken, "PUT", invalid),
      "Fractional personal." + field);
    await expectDenied(await request(path + "/profile/" + field, owner.idToken, "PUT", 999999),
      "Direct change of base " + field);
  }
  const modified = {
    ...initial, profile: { ...profile, coins: 999999, tickets: 999999, matches: 999999, wins: 999999 }
  };
  await expectDenied(await request(path, owner.idToken, "PUT", modified), "Replace protected snapshot");
  await expectDenied(await request(personal, owner.idToken, "PUT", { ...revision, profile: modified.profile }),
    "Out-of-range personal save");
  const stored = await (await request(path, owner.idToken)).json();
  assert.deepEqual(stored.profile, profile);
  assert.deepEqual(stored.personal.profile, next.profile);
  assert.equal(stored.personal.rev, 1);
  assert.equal((await request(personal, owner.idToken, "PUT", revision)).status, 200);

  console.log("PASS root rules, protected balances, private revisions, ownership and codes");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
