/* Vanta Waves preset from the project's chosen background. */
(() => {
    const target = document.getElementById('vanta-waves');
    if (!target || !window.VANTA?.WAVES || !window.THREE) {
        return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let effect = null;

    const update = () => {
        if (reducedMotion.matches) {
            effect?.destroy();
            effect = null;
            return;
        }
        if (effect) {
            return;
        }
        try {
            effect = window.VANTA.WAVES({
                el: target,
                THREE: window.THREE,
                backgroundAlpha: 1,
                color: 9737428,
                gyroControls: false,
                minHeight: 200,
                minWidth: 200,
                mouseControls: true,
                scale: 1,
                scaleMobile: 1,
                shininess: 70,
                touchControls: true,
                waveHeight: 25,
                waveSpeed: 0.5,
                zoom: 0.7624361568579331,
            });
        } catch (error) {
            // Keep the CSS background when WebGL is unavailable.
            effect = null;
        }
    };

    update();
    reducedMotion.addEventListener('change', update);
})();
