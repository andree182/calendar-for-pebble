/*
 * plugin.js — adapter for the Pebble app's calendar/event plugin source.
 *
 * A phone with Pebble app 2.0+ exposes calendar plugins through
 * Pebble.subscribeToSource({ category: 'calendar', item: 'event', ... }).
 * The plugin (e.g. Calendar Enhanced + iCal) sends an envelope of
 * SourceInstance objects whose properties carry shortText/longText/timestamp/
 * boolean shapes. Here we turn those instances into the plain event objects
 * ics.js already knows how to expand and summarise.
 *
 * Exported for node unit tests.
 */

function textProperty(prop) {
  if (!prop || typeof prop !== 'object') return '';
  if (prop.longText && typeof prop.longText.text === 'string') return prop.longText.text;
  if (prop.shortText && typeof prop.shortText.text === 'string') return prop.shortText.text;
  return '';
}

function boolProperty(prop) {
  return !!(prop && prop.boolean && prop.boolean.value === true);
}

function timestampProperty(prop) {
  if (prop && prop.timestamp && typeof prop.timestamp.value === 'number' &&
      isFinite(prop.timestamp.value)) {
    return prop.timestamp.value;
  }
  return null;
}

// An all-day event's timestamp is UTC midnight (built-in Android and the
// calendar-ical plugin both send it that way). Build a local date from the UTC
// calendar parts so the event lands on the same printed day in every zone.
function allDayLocalDate(seconds) {
  var d = new Date(seconds * 1000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function nextLocalDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
}

// Convert one plugin update envelope into events for ics.expandEvents().
function instancesToEvents(envelope) {
  var instances = (envelope && Array.isArray(envelope.instances)) ? envelope.instances : [];
  var out = [];

  for (var i = 0; i < instances.length; i++) {
    var inst = instances[i] || {};
    var props = inst.properties || {};
    var startSec = timestampProperty(props.starts_at);
    if (startSec === null) continue;

    var endSec = timestampProperty(props.ends_at);
    var allDay = boolProperty(props.all_day);
    var start, end;

    if (allDay) {
      start = allDayLocalDate(startSec);
      end = (endSec !== null) ? allDayLocalDate(endSec) : nextLocalDay(start);
      if (end <= start) end = nextLocalDay(start);
    } else {
      start = new Date(startSec * 1000);
      end = (endSec !== null) ? new Date(endSec * 1000) : new Date(start.getTime());
      if (end < start) end = new Date(start.getTime());
    }

    out.push({
      uid: 'plugin-' + (inst.instanceId != null ? inst.instanceId : i),
      title: textProperty(props.name) || '(no title)',
      start: start,
      end: end,
      allDay: allDay,
      source: 'plugin',
      calendar: textProperty(props.calendar)
    });
  }

  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    instancesToEvents: instancesToEvents,
    textProperty: textProperty,
    boolProperty: boolProperty,
    timestampProperty: timestampProperty
  };
}
