gopeed.events.onResolve(async function (ctx) {
    const url = ctx.req.url;

    // Przechwyć tylko linki OTA (component-ota lub /ota/ w ścieżce)
    if (!url.includes("component-ota") && !url.includes("/ota/")) {
        return;
    }

    // Nagłówki wymagane przez serwery BBK OTA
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

    // Wyodrębnij nazwę pliku z URL (np. da5cf911a6224bd29b39472b78d77d24.zip)
    const urlParts = url.split("/");
    const fileName = urlParts[urlParts.length - 1];
    if (fileName && fileName.endsWith(".zip")) {
        ctx.req.putLabel("ota-filename", fileName);
    }

    gopeed.logger.info("OTA link detected:", url);
});
