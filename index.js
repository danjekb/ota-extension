gopeed.events.onResolve(async function (ctx) {
    const url = ctx.req.url;

    // Przechwyć tylko linki OTA (component-ota lub /ota/ w ścieżce)
    if (!url.includes("component-ota") && !url.includes("/ota/")) {
        return;
    }

    // Nagłówki wymagane przez serwery BBK OTA (z OtaResolver.kt w OTA Pulse)
    ctx.req.putHeader("User-Agent", gopeed.settings.userAgent);
    ctx.req.putHeader("Accept", "*/*");
    ctx.req.putHeader("Accept-Encoding", "identity");
    ctx.req.putHeader("Connection", "Keep-Alive");
    ctx.req.putHeader("Cache-Control", "no-cache");

    if (gopeed.settings.userId) {
        ctx.req.putHeader("userId", gopeed.settings.userId);
    }

    // Etykiety do identyfikacji zadania OTA
    ctx.req.putLabel("ota-source", "bbk-component");
    ctx.req.putLabel("download-type", "ota-zip");

    // Wyodrębnij nazwę pliku z URL
    const urlParts = url.split("/");
    const fileName = urlParts[urlParts.length - 1];
    if (fileName && fileName.endsWith(".zip")) {
        ctx.req.putLabel("ota-filename", fileName);
    }

    gopeed.logger.info("OTA link detected:", url);
});

gopeed.events.onError(async function (ctx) {
    const error = ctx.error;
    const url = ctx.task.meta.req.url;

    // Sprawdź czy to błąd 403 / Forbidden / wygasły token
    const errorMsg = String(error || "");
    if (!errorMsg.includes("403") && !errorMsg.includes("Forbidden") && !errorMsg.includes("expired")) {
        return;
    }

    gopeed.logger.info("OTA download blocked (403/expired), trying WebView refresh:", url);

    try {
        // Otwórz WebView aby uzyskać sesję/cookies (jak w OTA Pulse)
        const page = await gopeed.runtime.webview.open(url);

        // Poczekaj na załadowanie strony
        await page.waitForFunction("document.readyState === 'complete'", { timeoutMs: 15000 });

        // Pobierz cookies z WebView
        const cookies = await page.getCookies();

        // Ustaw cookies jako nagłówek Cookie
        if (cookies && cookies.length > 0) {
            const cookieHeader = cookies.map(c => c.name + "=" + c.value).join("; ");
            ctx.task.meta.req.putHeader("Cookie", cookieHeader);
            gopeed.logger.info("WebView cookies set:", cookieHeader.substring(0, 80) + "...");
        }

        // Odśwież nagłówki BBK
        ctx.task.meta.req.putHeader("User-Agent", gopeed.settings.userAgent);
        ctx.task.meta.req.putHeader("Accept", "*/*");
        ctx.task.meta.req.putHeader("Accept-Encoding", "identity");
        ctx.task.meta.req.putHeader("Connection", "Keep-Alive");
        ctx.task.meta.req.putHeader("Cache-Control", "no-cache");

        if (gopeed.settings.userId) {
            ctx.task.meta.req.putHeader("userId", gopeed.settings.userId);
        }

        // Wznów zadanie z odświeżonymi nagłówkami
        await ctx.task.Continue();
        gopeed.logger.info("OTA task resumed after WebView refresh");
    } catch (e) {
        gopeed.logger.error("WebView refresh failed:", String(e));
    }
});
