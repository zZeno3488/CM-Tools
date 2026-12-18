(function () {
    'use strict';

    let isEnabled = true;
    let scanIntervalId = null;

    function syncInterval() {
        if (isEnabled) {
            muteCustomPlayer();
            if (!scanIntervalId) {
                scanIntervalId = setInterval(muteCustomPlayer, 500);
            }
        } else if (scanIntervalId) {
            clearInterval(scanIntervalId);
            scanIntervalId = null;
        }
    }

    chrome.storage.local.get({ enableAutoMute: true }, (res) => {
        isEnabled = res.enableAutoMute;
        syncInterval();
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableAutoMute) {
            isEnabled = changes.enableAutoMute.newValue;
            syncInterval();
        }
    });

    function muteCustomPlayer() {
        if (!isEnabled) return;

        const candidates = Array.from(document.querySelectorAll('button, span, [role="button"]'));
        const flvButton = candidates.find(el => el.innerText && el.innerText.trim().toLowerCase() === 'flv');

        if (flvButton && flvButton.previousElementSibling) {
            const volBtn = flvButton.previousElementSibling;
            const isUnmuted = volBtn.querySelector('[data-icon="sound"]') || volBtn.innerHTML.includes('sound');

            if (isUnmuted) {
                volBtn.click();
            }
        }

        document.querySelectorAll('video, audio').forEach(media => {
            if (!media.muted || media.volume > 0) {
                media.muted = true;
                media.volume = 0;
            }
        });
    }
})();
