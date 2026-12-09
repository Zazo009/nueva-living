// One place that talks to Meta's Conversions API.
//
// Two callers send events: nueva-lead when an enquiry arrives, and
// nueva-crm-event when that enquiry later becomes a viewing or a reservation.
// They share this because the parts that are easy to get wrong -- the
// normalisation before hashing, the timeout, never throwing -- should be got
// right once rather than twice.
const crypto = require('crypto');

// Graph versions are retired about two years after release, and a retired one
// does not degrade -- it answers an error, every event, with nothing else
// changing. This was v21.0 (October 2024), which the CRM's own lead fetch had
// already moved past: it reads leads on v26.0. Two versions for one
// integration is one of them being forgotten, so this follows that one.
const API_VERSION = 'v26.0';
const TIMEOUT_MS = 2500;

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

// For values that are one opaque string and never contain a space: tokens,
// dataset ids, shared secrets. clean() collapses a newline into a space,
// which for prose is right and for a token is a disaster -- the token stays
// broken and now looks intact. A dataset token pasted into Netlify with a
// line break produced exactly this, and Meta's answer was
//   {"error":{"message":"Bad signature","code":190}}
// which names neither the variable nor the whitespace. Credentials get every
// whitespace character removed instead.
const credential = (value) => String(value ?? '').replace(/\s+/g, '');
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

// Meta's normalisation, not ours. An unnormalised hash is a valid hash of the
// wrong string: it is accepted, it matches nobody, and nothing reports an
// error -- which is the worst way for this to fail.
const normalizedEmail = (value) => clean(value).trim().toLowerCase();
const normalizedPhone = (value) => clean(value).replace(/\D/g, '');

// Raw personal data never leaves here. Email and phone are hashed; the cookie
// values and the request metadata are not personal data and Meta matches them
// as they are.
function hashedUserData({ email, phone, fbp, fbc, leadId, ip, userAgent } = {}) {
  const userData = {};
  const em = normalizedEmail(email);
  if (em) userData.em = [sha256(em)];
  const ph = normalizedPhone(phone);
  if (ph) userData.ph = [sha256(ph)];
  // Meta's own lead ID, which it ranks above every other key. Sent as the
  // digits it arrived as and never through Number(): these run to 17 digits,
  // and about half of the 17-digit ones do not survive a double -- they come
  // back off by one, which is not an error anywhere, just a valid-looking ID
  // belonging to somebody else. Not personal data of ours, and Meta matches
  // it unhashed.
  const lead = clean(leadId).replace(/\D/g, '');
  if (lead) userData.lead_id = lead;
  const p = clean(fbp);
  if (p) userData.fbp = p;
  const c = clean(fbc);
  if (c) userData.fbc = c;
  const addr = clean(ip).split(',')[0].trim();
  if (addr) userData.client_ip_address = addr;
  const agent = clean(userAgent);
  if (agent) userData.client_user_agent = agent;
  return userData;
}

// Meta types lead_id as an integer, and it runs to 17 digits. Both facts
// matter at once: JSON.stringify of a Number loses about half of those to
// rounding, and a quoted string is not the type the spec asks for. So it is
// carried through the object as digits, then unquoted in the serialised body
// -- the only place a JSON integer too large for a double can be produced
// without a BigInt dependency. Digits only, so the replacement cannot alter
// anything but the one value.
function serialize(event, token) {
  const body = JSON.stringify({ data: [event], access_token: token });
  const lead = event.user_data && event.user_data.lead_id;
  if (!lead) return body;
  return body.replace(`"lead_id":"${lead}"`, `"lead_id":${lead}`);
}

// Always resolves. A slow or unhappy Meta must never be able to fail the
// request that triggered it -- a lead is worth more than its measurement.
async function sendMetaEvent({
  token, datasetId, eventName, eventId, eventTime, sourceUrl,
  actionSource = 'website', userData = {}, customData, label = 'Meta CAPI', timeoutMs = TIMEOUT_MS,
}) {
  if (!token || !datasetId || !eventName) return { sent: false, reason: 'not configured' };
  if (!Object.keys(userData).length) return { sent: false, reason: 'no matchable user data' };

  const event = {
    event_name: eventName,
    event_time: eventTime || Math.floor(Date.now() / 1000),
    action_source: actionSource,
    user_data: userData,
  };
  if (eventId) event.event_id = eventId;
  if (sourceUrl) event.event_source_url = sourceUrl;
  if (customData && Object.keys(customData).length) event.custom_data = customData;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://graph.facebook.com/${API_VERSION}/${datasetId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // In the body, not the query string, so it stays out of URL logs.
      body: serialize(event, token),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`${label} rejected event`, {
        event: eventName,
        status: res.status,
        response: clean(await res.text()).slice(0, 300),
      });
      return { sent: false, reason: `http ${res.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.error(`${label} request failed`, { event: eventName, message: error.message || 'Unknown error' });
    return { sent: false, reason: 'request failed' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { clean, credential, sha256, normalizedEmail, normalizedPhone, hashedUserData, sendMetaEvent };
