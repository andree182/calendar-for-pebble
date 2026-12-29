/*
 * Plain-node unit test for src/pkjs/plugin.js — no Pebble/network needed.
 * Run: node pkjs-test/test-plugin.js
 */
var plugin = require('../src/pkjs/plugin.js');
var ics = require('../src/pkjs/ics.js');

var failures = 0;
function assert(cond, msg) {
  if (cond) { console.log('  ok   - ' + msg); }
  else { console.log('  FAIL - ' + msg); failures++; }
}

var envelope = {
  instances: [
    {
      instanceId: 'a',
      properties: {
        name: { longText: { text: 'Team standup' } },
        starts_at: { timestamp: { value: Date.UTC(2026, 5, 1, 9, 0) / 1000 } },
        ends_at: { timestamp: { value: Date.UTC(2026, 5, 1, 9, 30) / 1000 } },
        all_day: { boolean: { value: false } }
      }
    },
    {
      instanceId: 'b',
      properties: {
        name: { longText: { text: 'Holiday' } },
        starts_at: { timestamp: { value: Date.UTC(2026, 5, 12, 0) / 1000 } },
        ends_at: { timestamp: { value: Date.UTC(2026, 5, 13, 0) / 1000 } },
        all_day: { boolean: { value: true } }
      }
    }
  ]
};

var events = plugin.instancesToEvents(envelope);
assert(events.length === 2, 'converted two plugin events');
assert(events[0].title === 'Team standup', 'reads longText title');
assert(events[0].allDay === false, 'timed event is not all-day');
assert(events[1].allDay === true, 'all-day flag preserved');
assert(events[1].start.getFullYear() === 2026 && events[1].start.getMonth() === 5 &&
       events[1].start.getDate() === 12, 'all-day event lands on the correct local date');
assert(events[1].end.getDate() === 13, 'all-day end is exclusive next day');

var summary = ics.monthSummary(ics.expandEvents(events,
  new Date(2026, 5, 1), new Date(2026, 6, 1)), 2026, 5);
assert(summary.counts[0] === 1, 'standup counted on June 1');
assert(summary.counts[11] === 1, 'holiday counted on June 12');

var fallback = plugin.instancesToEvents({ instances: [{ instanceId: 'x', properties: {
  name: { shortText: { text: 'Short only' } },
  starts_at: { timestamp: { value: Date.UTC(2026, 5, 2, 9, 0) / 1000 } },
  all_day: { boolean: { value: false } }
} }] });
assert(fallback.length === 1 && fallback[0].title === 'Short only', 'falls back to shortText');
assert(fallback[0].end.getTime() === fallback[0].start.getTime(), 'missing end uses zero duration');

console.log(failures === 0 ? '\nALL PASSED' : '\n' + failures + ' FAILURE(S)');
process.exit(failures === 0 ? 0 : 1);
