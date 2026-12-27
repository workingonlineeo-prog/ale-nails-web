(function () {
  "use strict";

  var STORAGE_KEY = "ale-nails-contabilidad-v1";
  var CARD_ID = "ale-report-export-card";
  var STYLE_ID = "ale-report-export-style";
  var MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var MONTHS_LONG = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  var DAYS_SHORT = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
  var DAYS_NOTEBOOK = ["DOM", "LUN", "MARTES", "MIÉR", "JUEVES", "VIER", "SÁB"];
  var PERIOD_LABELS = {
    Semana: "week",
    Quincena: "fortnight",
    Mes: "month",
    Año: "year",
  };

  var exporting = false;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function parseISO(iso) {
    var parts = String(iso).split("-").map(Number);
    return { y: parts[0] || 0, m: parts[1] || 0, d: parts[2] || 0 };
  }

  function toISO(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function addDays(iso, delta) {
    var p = parseISO(iso);
    return toISO(new Date(p.y, p.m - 1, p.d + delta));
  }

  function weekday(iso) {
    var p = parseISO(iso);
    return new Date(p.y, p.m - 1, p.d).getDay();
  }

  function money(amount) {
    var n = Number(amount) || 0;
    var sign = n < 0 ? "-" : "";
    var digits = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sign + "$ " + digits;
  }

  function loadData() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { services: [], transactions: [] };
      var parsed = JSON.parse(raw);
      return {
        services: Array.isArray(parsed.services) ? parsed.services : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      };
    } catch (err) {
      return { services: [], transactions: [] };
    }
  }

  function monthIndex(token) {
    var value = String(token || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    var i;
    for (i = 0; i < MONTHS_SHORT.length; i += 1) {
      if (MONTHS_SHORT[i] === value) return i + 1;
    }
    for (i = 0; i < MONTHS_LONG.length; i += 1) {
      var longName = MONTHS_LONG[i]
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      if (longName === value) return i + 1;
    }
    return 0;
  }

  function inferYear(day, month, preferredYear) {
    var candidates = [preferredYear, preferredYear - 1, preferredYear + 1];
    var i;
    for (i = 0; i < candidates.length; i += 1) {
      var iso = candidates[i] + "-" + pad(month) + "-" + pad(day);
      var p = parseISO(iso);
      var dt = new Date(p.y, p.m - 1, p.d);
      if (dt.getFullYear() === p.y && dt.getMonth() === p.m - 1 && dt.getDate() === p.d) {
        return candidates[i];
      }
    }
    return preferredYear;
  }

  function readPeriodFromDom() {
    var active = document.querySelector(".segments button.active");
    var labelEl = document.querySelector(".period-label");
    if (!active || !labelEl) return null;
    var typeLabel = (active.textContent || "").trim();
    var type = PERIOD_LABELS[typeLabel];
    if (!type) return null;
    var label = "";
    var nodes = labelEl.childNodes;
    var i;
    for (i = 0; i < nodes.length; i += 1) {
      if (nodes[i].nodeType === 3) label += nodes[i].textContent;
    }
    label = label.replace(/\s+/g, " ").trim();
    var today = new Date();
    var preferredYear = today.getFullYear();

    if (type === "year") {
      var year = Number(label);
      if (!year) return null;
      return {
        type: type,
        typeLabel: typeLabel,
        start: year + "-01-01",
        end: year + "-12-31",
        title: "Año · " + year,
      };
    }

    if (type === "month") {
      var monthMatch = label.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)\s+(\d{4})$/);
      if (!monthMatch) return null;
      var month = monthIndex(monthMatch[1]);
      var monthYear = Number(monthMatch[2]);
      if (!month || !monthYear) return null;
      var lastDay = new Date(monthYear, month, 0).getDate();
      return {
        type: type,
        typeLabel: typeLabel,
        start: monthYear + "-" + pad(month) + "-01",
        end: monthYear + "-" + pad(month) + "-" + pad(lastDay),
        title: "Mes · " + MONTHS_LONG[month - 1] + " " + monthYear,
      };
    }

    var sameMonth = label.match(/^(\d{1,2})\s*[–-]\s*(\d{1,2})\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)$/);
    var crossMonth = label.match(
      /^(\d{1,2})\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)\s*[–-]\s*(\d{1,2})\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)$/,
    );
    var crossYear = label.match(
      /^(\d{1,2})\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)\s+(\d{4})\s*[–-]\s*(\d{1,2})\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)\s+(\d{4})$/,
    );

    var start;
    var end;
    if (crossYear) {
      start = crossYear[3] + "-" + pad(monthIndex(crossYear[2])) + "-" + pad(Number(crossYear[1]));
      end = crossYear[6] + "-" + pad(monthIndex(crossYear[5])) + "-" + pad(Number(crossYear[4]));
    } else if (sameMonth) {
      var m = monthIndex(sameMonth[3]);
      var y = inferYear(Number(sameMonth[1]), m, preferredYear);
      start = y + "-" + pad(m) + "-" + pad(Number(sameMonth[1]));
      end = y + "-" + pad(m) + "-" + pad(Number(sameMonth[2]));
    } else if (crossMonth) {
      var m1 = monthIndex(crossMonth[2]);
      var m2 = monthIndex(crossMonth[4]);
      var y1 = inferYear(Number(crossMonth[1]), m1, preferredYear);
      var y2 = m2 < m1 ? y1 + 1 : y1;
      start = y1 + "-" + pad(m1) + "-" + pad(Number(crossMonth[1]));
      end = y2 + "-" + pad(m2) + "-" + pad(Number(crossMonth[3]));
    } else {
      return null;
    }

    return {
      type: type,
      typeLabel: typeLabel,
      start: start,
      end: end,
      title: typeLabel + " · " + formatRangeTitle(start, end),
    };
  }

  function formatRangeTitle(start, end) {
    var a = parseISO(start);
    var b = parseISO(end);
    if (a.y === b.y && a.m === b.m) {
      return a.d + " al " + b.d + " " + MONTHS_SHORT[a.m - 1] + " " + a.y;
    }
    if (a.y === b.y) {
      return a.d + " " + MONTHS_SHORT[a.m - 1] + " al " + b.d + " " + MONTHS_SHORT[b.m - 1] + " " + a.y;
    }
    return (
      a.d +
      " " +
      MONTHS_SHORT[a.m - 1] +
      " " +
      a.y +
      " al " +
      b.d +
      " " +
      MONTHS_SHORT[b.m - 1] +
      " " +
      b.y
    );
  }

  function dayHeading(iso) {
    var p = parseISO(iso);
    return DAYS_NOTEBOOK[weekday(iso)] + " " + p.d;
  }

  function buildReport(period) {
    var data = loadData();
    var inPeriod = data.transactions.filter(function (tx) {
      return tx && tx.date >= period.start && tx.date <= period.end;
    });
    inPeriod.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.createdAt === b.createdAt) return 0;
      return a.createdAt < b.createdAt ? -1 : 1;
    });

    var daysMap = {};
    var counts = {};
    var ingresos = 0;
    var gastos = 0;
    var comision = 0;
    var serviceCount = 0;

    inPeriod.forEach(function (tx) {
      if (!daysMap[tx.date]) daysMap[tx.date] = [];
      daysMap[tx.date].push(tx);
      if (tx.type === "income") {
        ingresos += Number(tx.amount) || 0;
        comision += Number(tx.salonCommission) || 0;
        serviceCount += 1;
        var name = (tx.serviceName || "Servicio").trim() || "Servicio";
        counts[name] = (counts[name] || 0) + 1;
      } else if (tx.type === "expense") {
        gastos += Number(tx.amount) || 0;
      }
    });

    var days = Object.keys(daysMap)
      .sort()
      .map(function (date) {
        return { date: date, heading: dayHeading(date), items: daysMap[date] };
      });

    var countRows = Object.keys(counts)
      .sort(function (a, b) {
        return counts[b] - counts[a] || a.localeCompare(b, "es");
      })
      .map(function (name) {
        return { name: name, count: counts[name] };
      });

    return {
      period: period,
      days: days,
      countRows: countRows,
      serviceCount: serviceCount,
      ingresos: ingresos,
      gastos: gastos,
      comision: comision,
      neto: ingresos - gastos - comision,
      empty: serviceCount === 0,
    };
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent =
      ".report-export-card{margin-top:14px;margin-bottom:18px;padding:16px}" +
      ".report-export-card h2{margin:0 0 6px;font-size:20px}" +
      ".report-export-card p{color:var(--muted);margin:0 0 12px;font-size:14px;line-height:1.45}" +
      ".report-export-status{min-height:18px;margin:10px 0 0;color:var(--sage);font-size:13px;font-weight:700}" +
      ".report-export-status.is-error{color:var(--terra)}";
    document.head.appendChild(style);
  }

  function setStatus(text, isError) {
    var el = document.querySelector("#" + CARD_ID + " .report-export-status");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isError);
  }

  function ensureCard() {
    injectStyles();
    var screen = document.querySelector(".phone > .screen");
    var segments = screen && screen.querySelector(".segments");
    if (!screen || !segments) {
      var existing = document.getElementById(CARD_ID);
      if (existing) existing.remove();
      return;
    }
    if (document.getElementById(CARD_ID)) return;

    var card = document.createElement("article");
    card.id = CARD_ID;
    card.className = "card report-export-card";
    card.innerHTML =
      "<h2>Exportar reporte</h2>" +
      "<p>Armá el listado del período, como en el cuaderno, para mandarlo al salón.</p>" +
      '<div class="stack">' +
      '<button class="btn btn-primary btn-block" type="button" data-report-export="png">Imagen (PNG)</button>' +
      '<button class="btn btn-secondary btn-block" type="button" data-report-export="pdf">PDF</button>' +
      "</div>" +
      '<p class="report-export-status" role="status"></p>';
    screen.appendChild(card);
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [];
    var current = "";
    words.forEach(function (word) {
      var next = current ? current + " " + word : word;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    });
    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  function measureReport(report, width) {
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    var padX = 36;
    var y = 36;
    y += 34; // brand
    y += 28; // title
    y += 26; // period
    y += 18;

    if (report.empty) {
      y += 48;
    } else {
      report.days.forEach(function (day) {
        var services = day.items.filter(function (tx) {
          return tx.type === "income";
        });
        if (!services.length) return;
        y += 34;
        services.forEach(function (tx) {
          y += 26;
          if (tx.comment) {
            ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
            y += wrapText(ctx, tx.comment, width - padX * 2 - 28).length * 18;
          }
          if ((Number(tx.salonCommission) || 0) > 0) y += 18;
        });
        y += 10;
      });
    }

    y += 18;
    y += 28;
    y += report.countRows.length * 24;
    y += 28;
    y += 28;
    y += 4 * 26;
    y += 40;
    return y;
  }

  function drawReport(ctx, report, width, height) {
    var padX = 36;
    ctx.fillStyle = "#FAF6F1";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, 16, 16, width - 32, height - 32, 24);
    ctx.fill();

    var y = 52;
    ctx.fillStyle = "#6E4F3A";
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("ALE NAILS  ·  CONTABILIDAD", padX, y);

    y += 36;
    ctx.fillStyle = "#3B2A20";
    ctx.font = "700 30px Lora, serif";
    ctx.fillText("Reporte de servicios", padX, y);

    y += 28;
    ctx.fillStyle = "#8A7568";
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(report.period.title, padX, y);

    y += 16;
    ctx.strokeStyle = "#E5DACD";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    y += 28;

    if (report.empty) {
      ctx.fillStyle = "#8A7568";
      ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("No hay servicios registrados en este período", padX, y);
      y += 36;
    } else {
      report.days.forEach(function (day) {
        var services = day.items.filter(function (tx) {
          return tx.type === "income";
        });
        if (!services.length) return;

        ctx.fillStyle = "#F4E4DF";
        roundRect(ctx, padX, y - 18, width - padX * 2, 30, 10);
        ctx.fill();
        ctx.fillStyle = "#6E4F3A";
        ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(day.heading, padX + 12, y + 2);
        y += 34;

        services.forEach(function (tx) {
          var name = (tx.serviceName || "Servicio").trim() || "Servicio";
          ctx.fillStyle = "#3B2A20";
          ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
          ctx.fillText("1", padX + 4, y);
          ctx.fillText(name, padX + 28, y);
          ctx.fillStyle = "#6E4F3A";
          ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
          var price = money(tx.amount);
          ctx.fillText(price, width - padX - ctx.measureText(price).width, y);
          y += 22;

          if (tx.comment) {
            ctx.fillStyle = "#8A7568";
            ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
            wrapText(ctx, tx.comment, width - padX * 2 - 28).forEach(function (line) {
              ctx.fillText(line, padX + 28, y);
              y += 18;
            });
          }
          if ((Number(tx.salonCommission) || 0) > 0) {
            ctx.fillStyle = "#B85C4F";
            ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
            ctx.fillText("Comisión salón: " + money(tx.salonCommission), padX + 28, y);
            y += 18;
          }
          y += 6;
        });
        y += 8;
      });
    }

    ctx.strokeStyle = "#E5DACD";
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    y += 30;

    ctx.fillStyle = "#3B2A20";
    ctx.font = "700 22px Lora, serif";
    ctx.fillText("Resumen", padX, y);
    y += 28;

    if (!report.countRows.length) {
      ctx.fillStyle = "#8A7568";
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Sin servicios para contar", padX, y);
      y += 26;
    } else {
      report.countRows.forEach(function (row) {
        ctx.fillStyle = "#3B2A20";
        ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(row.name + " × " + row.count, padX, y);
        y += 24;
      });
    }

    ctx.fillStyle = "#6E4F3A";
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Total: " + report.serviceCount + " servicios", padX, y);
    y += 30;

    var finance = [
      ["Ingresos", money(report.ingresos), "#4F7A5B"],
      ["Comisión Salón", money(report.comision ? -report.comision : 0), "#B85C4F"],
      ["Gastos", money(report.gastos ? -report.gastos : 0), "#B85C4F"],
      ["Neto", money(report.neto), report.neto < 0 ? "#B85C4F" : "#4F7A5B"],
    ];
    finance.forEach(function (row) {
      ctx.fillStyle = "#8A7568";
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row[0], padX, y);
      ctx.fillStyle = row[2];
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row[1], width - padX - ctx.measureText(row[1]).width, y);
      y += 26;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function renderPngCanvas(report) {
    var width = 780;
    var height = Math.max(420, measureReport(report, width) + 12);
    var scale = 2;
    if (height * scale > 8000) scale = Math.max(1, Math.floor(8000 / height));
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    var ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    drawReport(ctx, report, width, height);
    return canvas;
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(
          function (blob) {
            if (blob) resolve(blob);
            else reject(new Error("No se pudo generar el archivo."));
          },
          type,
          quality,
        );
        return;
      }
      try {
        var dataUrl = canvas.toDataURL(type, quality);
        var parts = dataUrl.split(",");
        var binary = atob(parts[1]);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        resolve(new Blob([bytes], { type: type }));
      } catch (err) {
        reject(err);
      }
    });
  }

  function renderPdfPages(report) {
    var pageWidth = 794;
    var pageHeight = 1123;
    var full = renderPngCanvas(report);
    var scale = full.width / 780;
    var sliceHeight = Math.floor(pageHeight * scale);
    var pages = [];
    var offset = 0;
    while (offset < full.height) {
      var canvas = document.createElement("canvas");
      canvas.width = full.width;
      canvas.height = Math.min(sliceHeight, full.height - offset);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FAF6F1";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(full, 0, offset, full.width, canvas.height, 0, 0, full.width, canvas.height);
      pages.push(canvas);
      offset += canvas.height;
    }
    return pages;
  }

  function jpegBytesFromCanvas(canvas) {
    var dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    var binary = atob(dataUrl.split(",")[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function buildPdf(pages) {
    var encoder = new TextEncoder();
    var objects = [];
    function addObject(content) {
      objects.push(content);
      return objects.length;
    }

    var pageIds = [];
    var imageIds = [];
    var contentIds = [];
    pages.forEach(function (page) {
      imageIds.push(0);
      contentIds.push(0);
      pageIds.push(0);
    });

    var catalogId = addObject("");
    var pagesId = addObject("");

    pages.forEach(function (page, index) {
      var jpeg = jpegBytesFromCanvas(page);
      var imgHeader =
        "<< /Type /XObject /Subtype /Image /Width " +
        page.width +
        " /Height " +
        page.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        jpeg.length +
        " >>\nstream\n";
      var imgObj = concatBytes(encoder.encode(imgHeader), jpeg, encoder.encode("\nendstream"));
      imageIds[index] = addObject(imgObj);

      var pageW = 595.28;
      var pageH = 841.89;
      var drawH = (page.height / page.width) * pageW;
      var content =
        "q\n" +
        pageW.toFixed(2) +
        " 0 0 " +
        drawH.toFixed(2) +
        " 0 " +
        (pageH - drawH).toFixed(2) +
        " cm\n/Im0 Do\nQ\n";
      var contentBytes = encoder.encode(content);
      contentIds[index] = addObject(
        concatBytes(
          encoder.encode("<< /Length " + contentBytes.length + " >>\nstream\n"),
          contentBytes,
          encoder.encode("endstream"),
        ),
      );

      pageIds[index] = addObject(
        "<< /Type /Page /Parent " +
          pagesId +
          " 0 R /MediaBox [0 0 " +
          pageW.toFixed(2) +
          " " +
          pageH.toFixed(2) +
          "] /Resources << /XObject << /Im0 " +
          imageIds[index] +
          " 0 R >> >> /Contents " +
          contentIds[index] +
          " 0 R >>",
      );
    });

    objects[catalogId - 1] = "<< /Type /Catalog /Pages " + pagesId + " 0 R >>";
    objects[pagesId - 1] =
      "<< /Type /Pages /Kids [" +
      pageIds
        .map(function (id) {
          return id + " 0 R";
        })
        .join(" ") +
      "] /Count " +
      pageIds.length +
      " >>";

    var chunks = [encoder.encode("%PDF-1.4\n")];
    var offsets = [0];
    var cursor = chunks[0].length;
    objects.forEach(function (obj, index) {
      offsets.push(cursor);
      var prefix = encoder.encode(index + 1 + " 0 obj\n");
      var body = typeof obj === "string" ? encoder.encode(obj + "\n") : obj;
      var suffix = encoder.encode("endobj\n");
      chunks.push(prefix, body, suffix);
      cursor += prefix.length + body.length + suffix.length;
    });

    var xrefStart = cursor;
    var xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    for (var i = 1; i < offsets.length; i += 1) {
      xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    xref +=
      "trailer\n<< /Size " +
      (objects.length + 1) +
      " /Root " +
      catalogId +
      " 0 R >>\nstartxref\n" +
      xrefStart +
      "\n%%EOF";
    chunks.push(encoder.encode(xref));
    return new Blob(chunks, { type: "application/pdf" });
  }

  function concatBytes() {
    var total = 0;
    var i;
    for (i = 0; i < arguments.length; i += 1) total += arguments[i].length;
    var out = new Uint8Array(total);
    var offset = 0;
    for (i = 0; i < arguments.length; i += 1) {
      out.set(arguments[i], offset);
      offset += arguments[i].length;
    }
    return out;
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function shareOrDownload(blob, filename, title) {
    var file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.share) {
      try {
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: title, text: title });
          return "shared";
        }
      } catch (err) {
        if (err && err.name === "AbortError") return "cancelled";
      }
    }
    downloadBlob(blob, filename);
    return "downloaded";
  }

  async function exportReport(kind) {
    if (exporting) return;
    var period = readPeriodFromDom();
    if (!period) {
      setStatus("No se pudo leer el período seleccionado.", true);
      return;
    }
    exporting = true;
    setStatus("Preparando el reporte…");
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      var report = buildReport(period);
      var stamp = period.start;
      var title = "Ale Nails · Reporte de servicios";
      if (kind === "png") {
        var canvas = renderPngCanvas(report);
        var png = await canvasToBlob(canvas, "image/png");
        var pngResult = await shareOrDownload(png, "ale-nails-reporte-" + stamp + ".png", title);
        setStatus(pngResult === "shared" ? "Imagen lista para compartir." : "Imagen descargada.");
        window.__aleNailsLastReport = { kind: "png", blob: png, report: report };
      } else {
        var pages = renderPdfPages(report);
        var pdf = buildPdf(pages);
        var pdfResult = await shareOrDownload(pdf, "ale-nails-reporte-" + stamp + ".pdf", title);
        setStatus(pdfResult === "shared" ? "PDF listo para compartir." : "PDF descargado.");
        window.__aleNailsLastReport = { kind: "pdf", blob: pdf, report: report };
      }
    } catch (err) {
      setStatus("No se pudo exportar el reporte. Probá de nuevo.", true);
    } finally {
      exporting = false;
    }
  }

  function onClick(event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    var button = target.closest("[data-report-export]");
    if (!button) return;
    event.preventDefault();
    exportReport(button.getAttribute("data-report-export"));
  }

  function start() {
    injectStyles();
    ensureCard();
    document.addEventListener("click", onClick);
    var observer = new MutationObserver(function () {
      ensureCard();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
