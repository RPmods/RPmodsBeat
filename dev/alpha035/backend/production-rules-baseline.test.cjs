/* Compiles the root production rules and records legacy account behavior.
 * The direct balance write asserted below is a KNOWN SECURITY GAP, not a desired feature.
 * The future authoritative-economy migration must invert this assertion.
 */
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
    coins: 10,
    tickets: 1,
    matches: 0,
    wins: 0
  };
  const initial = { profile, updatedAt: Date.now() };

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

  // The live client already requires whole-number counters before hydrating or saving.
  // Keep the same valid write path while rejecting fractions at the database boundary.
  const integerUpdate = {
    profile: { ...profile, coins: profile.coins + 1 },
    updatedAt: Date.now()
  };
  const acceptedUpdate = await request("users/" + owner.localId, owner.idToken, "PUT", integerUpdate);
  assert.equal(acceptedUpdate.status, 200, "A normal integer profile save must remain allowed.");

  for (const field of ["coins", "tickets", "matches", "wins"]) {
    const invalid = {
      profile: { ...integerUpdate.profile, [field]: integerUpdate.profile[field] + 0.5 },
      updatedAt: Date.now()
    };
    await expectValidationRejected(
      await request("users/" + owner.localId, owner.idToken, "PUT", invalid),
      "Fractional profile." + field
    );
    const unchanged = await request("users/" + owner.localId, owner.idToken);
    assert.deepEqual((await unchanged.json()).profile, integerUpdate.profile,
      "Rejected fractional profile." + field + " must not alter stored data.");
  }

  await expectValidationRejected(
    await request("users/" + owner.localId, owner.idToken, "PUT", {
      profile: integerUpdate.profile,
      updatedAt: Date.now() + 0.5
    }),
    "Fractional updatedAt"
  );

  // This remains a KNOWN GAP: a whole-number balance can still be forged by its owner.
  // The rule change above validates data shape only; it does not make the economy server-authoritative.
  // Existing direct profile writes are intentionally preserved until the client migration is ready.
  // This currently passes because /users/$uid grants an authenticated owner a write
  // to the complete legacy record and the profile validation only bounds these values.
  const modified = {
    profile: {
      ...integerUpdate.profile,
      coins: 999999,
      tickets: 999999,
      matches: 999999,
      wins: 999999
    },
    updatedAt: Date.now()
  };
  const balanceWrite = await request("users/" + owner.localId, owner.idToken, "PUT", modified);
  assert.equal(balanceWrite.status, 200, "Expected the current legacy rules behavior to be recorded.");

  const afterWrite = await request("users/" + owner.localId, owner.idToken);
  const stored = await afterWrite.json();
  assert.equal(stored.profile.coins, 999999);
  assert.equal(stored.profile.tickets, 999999);
  assert.equal(stored.profile.matches, 999999);
  assert.equal(stored.profile.wins, 999999);

  console.log("PASS root database.rules.json compiles in the Realtime Database emulator");
  console.log("PASS legacy own-profile access and cross-account denial");
  console.log("KNOWN GAP reproduced: owner client can directly change coins, tickets, matches and wins");
  console.log("PASS protected codes reject direct client writes");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
