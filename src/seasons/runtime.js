(function (g) {
  "use strict";
  var list = g.TSD_MODES || [];
  var MODES = {};
  list.forEach(function (m) {
    MODES[m.id] = m;
  });

  function easterWestern(y) {
    var a = y % 19,
      b = Math.floor(y / 100),
      c = y % 100,
      d = Math.floor(b / 4),
      e = b % 4;
    var f = Math.floor((b + 8) / 25),
      h = (19 * a + b - d - Math.floor((b - f + 1) / 3) + 15) % 30;
    var l = (32 + 2 * e + 2 * Math.floor(c / 4) - h - (c % 4)) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451);
    var n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  }

  function easterOrthodox(y) {
    var d = (19 * (y % 19) + 15) % 30,
      e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7,
      n = d + e + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1 + Math.floor(y / 100) - Math.floor(y / 400) - 2);
  }

  function day(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  }

  function dayOfYear(date) {
    return Math.round((day(date) - new Date(date.getFullYear(), 0, 1).getTime()) / 864e5) + 1;
  }

  function md(date) {
    return (date.getMonth() + 1) * 100 + date.getDate();
  }

  function parse(s) {
    var p = s.split("-");
    return +p[0] * 100 + +p[1];
  }

  function matches(rule, date) {
    if (rule.months) return rule.months.indexOf(date.getMonth() + 1) !== -1;
    if (rule.dayOfYear) return dayOfYear(date) === rule.dayOfYear;
    if (rule.easter) {
      var t = day(date),
        y = date.getFullYear();
      return [easterWestern(y), easterOrthodox(y)].some(function (e) {
        return t >= day(e) - rule.easter[0] * 864e5 && t <= day(e) + rule.easter[1] * 864e5;
      });
    }
    var now = md(date),
      from = parse(rule.from),
      to = parse(rule.to);
    return from <= to ? now >= from && now <= to : now >= from || now <= to;
  }

  function detect(date) {
    date = date || new Date();
    for (var i = 0; i < list.length; i++) {
      if (
        list[i].when.some(function (r) {
          return matches(r, date);
        })
      )
        return list[i].id;
    }
    return list.length ? list[list.length - 1].id : "";
  }

  function read(kind, key) {
    try {
      return g[kind].getItem(key);
    } catch (e) {
      return null;
    }
  }

  function write(kind, key, value) {
    try {
      value == null ? g[kind].removeItem(key) : g[kind].setItem(key, value);
    } catch (e) {}
  }

  function current() {
    var url = null;
    try {
      url = new URLSearchParams(g.location.search).get("season");
    } catch (e) {}
    if (url === "auto") write("sessionStorage", "tsd:mode", null);
    else if (url && MODES[url]) write("sessionStorage", "tsd:mode", url);
    var chosen = read("sessionStorage", "tsd:mode") || read("localStorage", "tsd:mode");
    var auto = detect();
    var id = chosen && MODES[chosen] ? chosen : auto;
    return { id: id, auto: auto, chosen: chosen && MODES[chosen] ? chosen : null, mode: MODES[id] };
  }

  function media(q) {
    try {
      return g.matchMedia(q).matches;
    } catch (e) {
      return false;
    }
  }

  function perf() {
    var pref = read("localStorage", "tsd:perf");
    if (pref === "lite") return "low";
    if (pref === "full") return "high";
    var measured = read("sessionStorage", "tsd:perf-auto");
    if (measured) return measured;
    var n = g.navigator || {},
      mem = n.deviceMemory || 8,
      cpu = n.hardwareConcurrency || 8;
    if (
      media("(prefers-reduced-motion: reduce)") ||
      (n.connection && (n.connection.saveData || /2g/.test(n.connection.effectiveType))) ||
      mem <= 2 ||
      cpu <= 2
    )
      return "low";
    if (mem <= 4 || cpu <= 4 || media("(pointer: coarse)")) return "mid";
    return "high";
  }

  function classic() {
    return read("localStorage", "tsd:classic") === "on";
  }

  function effectsEnabled() {
    if (classic()) return false;
    var pref = read("localStorage", "tsd:fx");
    if (pref) return pref === "on";
    return perf() !== "low";
  }

  function apply() {
    var c = current(),
      root = g.document.documentElement;
    root.setAttribute("data-mode", classic() ? "classic" : c.id);
    root.setAttribute("data-perf", perf());
    root.setAttribute("data-fx", effectsEnabled() ? "on" : "off");
    return c;
  }

  // One listener for every 3D emoji of src/lib/emoji.ts (errors do not bubble, so it listens while they go down)
  if (g.document)
    g.document.addEventListener(
      "error",
      function (e) {
        var img = e.target;
        if (img.classList && img.classList.contains("tsd-emoji")) img.replaceWith(img.alt);
      },
      true,
    );

  g.TSDSeason = {
    MODES: MODES,
    detect: detect,
    current: current,
    apply: apply,
    read: read,
    write: write,
    choose: function (id) {
      write("sessionStorage", "tsd:mode", null);
      write("localStorage", "tsd:mode", id === "auto" ? null : id);
      return apply();
    },
    perf: perf,
    classic: classic,
    setClassic: function (on) {
      write("localStorage", "tsd:classic", on ? "on" : null);
      return apply();
    },
    setPerf: function (v) {
      write("sessionStorage", "tsd:perf-auto", null);
      write("localStorage", "tsd:perf", v === "auto" ? null : v);
      return apply();
    },
    setEffects: function (on) {
      write("localStorage", "tsd:fx", on ? "on" : "off");
      return apply();
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
