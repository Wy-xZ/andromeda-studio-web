/**
 * Andromeda Stage v5.1 — 16 Built-in Professional Cinematic Camera Presets
 * Exact After Effects pixel coordinates relative to Comp Center (0, 0, 0).
 */
(function (global) {
    'use strict';

    var BUILTIN_PRESETS = [
        {
            id: 'cine-dolly-push',
            name: 'Cinematic Push-In',
            category: 'Documental',
            builtin: true,
            description: 'Acercamiento lento y estable con sutil descenso vertical para planos narrativos.',
            rig: { mode: 'overlapping', overlap: 0.42, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 65, blurLevel: 85, shakeEnabled: true, shakeAmp: 5, shakeFreq: 0.35 },
            keyframes: [
                { id: 'kf1', label: 'Inicio', pos: { x: 0, y: -140, z: -3150 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Acercamiento', pos: { x: 0, y: -30, z: -2250 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 2.8, ease: 84 },
                { id: 'kf3', label: 'Asentamiento', pos: { x: 0, y: 0, z: -1950 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 2.4, ease: 88 }
            ]
        },
        {
            id: 'cine-parallax-drift',
            name: 'Parallax Drift',
            category: 'Mograph',
            builtin: true,
            description: 'Barrido lateral fluido que resalta la separación en Z entre capas con paralaje real.',
            rig: { mode: 'overlapping', overlap: 0.5, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 55, blurLevel: 75, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Izquierda', pos: { x: -720, y: -60, z: -2700 }, poi: { x: -80, y: 0, z: 0 }, roll: -1.5, focalLength: 50, duration: 0, ease: 80 },
                { id: 'kf2', label: 'Centro', pos: { x: 0, y: 20, z: -2420 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 2.2, ease: 82 },
                { id: 'kf3', label: 'Derecha', pos: { x: 720, y: -40, z: -2650 }, poi: { x: 80, y: 0, z: 0 }, roll: 1.5, focalLength: 50, duration: 2.4, ease: 86 }
            ]
        },
        {
            id: 'cine-heroic-low',
            name: 'Heroic Low-Angle Reveal',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Comienza en contrapicado bajo y asciende en arco suave hasta nivel de ojos.',
            rig: { mode: 'overlapping', overlap: 0.45, focalLength: 35, dofEnabled: true, dofMode: 'auto', aperture: 80, blurLevel: 90, shakeEnabled: true, shakeAmp: 5, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Contrapicado', pos: { x: -420, y: 760, z: -1950 }, poi: { x: 0, y: -120, z: 0 }, roll: -3, focalLength: 35, duration: 0, ease: 84 },
                { id: 'kf2', label: 'Ascenso', pos: { x: 180, y: 120, z: -2100 }, poi: { x: 0, y: -20, z: 0 }, roll: 1, focalLength: 42, duration: 2.4, ease: 82 },
                { id: 'kf3', label: 'Plano Hero', pos: { x: 0, y: -40, z: -1850 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 45, duration: 2.2, ease: 88 }
            ]
        },
        {
            id: 'cine-orbital-arc',
            name: 'Orbital Arc 45°',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Órbita envolvente de 45° con nulos superpuestos para una curva continua.',
            rig: { mode: 'overlapping', overlap: 0.55, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 70, blurLevel: 85, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Ángulo -25°', pos: { x: -1120, y: -180, z: -2400 }, poi: { x: 0, y: 0, z: 0 }, roll: -2, focalLength: 50, duration: 0, ease: 80 },
                { id: 'kf2', label: 'Frente', pos: { x: 0, y: -60, z: -2650 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 2.0, ease: 80 },
                { id: 'kf3', label: 'Ángulo +25°', pos: { x: 1120, y: -220, z: -2380 }, poi: { x: 0, y: 0, z: 0 }, roll: 2, focalLength: 50, duration: 2.2, ease: 85 }
            ]
        },
        {
            id: 'cine-whip-pan',
            name: 'Whip-Pan Transition',
            category: 'Transición',
            builtin: true,
            description: 'Desplazamiento lateral veloz con frenado orgánico e inclinación dinámica.',
            rig: { mode: 'overlapping', overlap: 0.35, focalLength: 50, dofEnabled: false, dofMode: 'auto', aperture: 40, blurLevel: 60, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.5 },
            keyframes: [
                { id: 'kf1', label: 'Origen', pos: { x: -1600, y: 0, z: -2500 }, poi: { x: -1600, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 0, ease: 90 },
                { id: 'kf2', label: 'Impulso', pos: { x: 0, y: 0, z: -2850 }, poi: { x: 0, y: 0, z: 0 }, roll: -5, focalLength: 42, duration: 0.9, ease: 92 },
                { id: 'kf3', label: 'Destino', pos: { x: 1600, y: 0, z: -2500 }, poi: { x: 1600, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 1.1, ease: 90 }
            ]
        },
        {
            id: 'cine-vertigo-dolly',
            name: 'Vertigo / Dolly Zoom',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Efecto Hitchcock: la cámara retrocede mientras la distancia focal comprime el fondo.',
            rig: { mode: 'overlapping', overlap: 0.3, focalLength: 28, dofEnabled: true, dofMode: 'auto', aperture: 60, blurLevel: 80, shakeEnabled: true, shakeAmp: 4, shakeFreq: 0.28 },
            keyframes: [
                { id: 'kf1', label: 'Angular 28mm', pos: { x: 0, y: 0, z: -1493 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 28, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Tele 85mm', pos: { x: 0, y: 0, z: -4533 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 85, duration: 3.6, ease: 86 }
            ]
        },
        {
            id: 'cine-crane-descent',
            name: 'Top-Down Crane Descent',
            category: 'Documental',
            builtin: true,
            description: 'Descenso en grúa desde plano picado (+38°) hasta encuadre frontal limpio.',
            rig: { mode: 'overlapping', overlap: 0.48, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 75, blurLevel: 90, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Picado Alto', pos: { x: 0, y: -1680, z: -2150 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 45, duration: 0, ease: 84 },
                { id: 'kf2', label: 'Descenso', pos: { x: 140, y: -620, z: -2450 }, poi: { x: 0, y: 0, z: 0 }, roll: 1, focalLength: 50, duration: 2.3, ease: 84 },
                { id: 'kf3', label: 'Nivel Ojos', pos: { x: 0, y: 0, z: -2600 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 50, duration: 2.3, ease: 88 }
            ]
        },
        {
            id: 'cine-3stop-tour',
            name: 'Depth Tour (3 Planos)',
            category: 'Mograph',
            builtin: true,
            description: 'Recorrido fluido atravesando 3 niveles de profundidad en Z con transición continua.',
            rig: { mode: 'overlapping', overlap: 0.5, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 85, blurLevel: 95, shakeEnabled: true, shakeAmp: 5, shakeFreq: 0.32 },
            keyframes: [
                { id: 'kf1', label: 'Plano 1', pos: { x: -480, y: -120, z: -2500 }, poi: { x: -320, y: 0, z: 0 }, roll: -1.5, focalLength: 50, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Plano 2', pos: { x: 460, y: 80, z: -1650 }, poi: { x: 260, y: 0, z: 800 }, roll: 1.5, focalLength: 50, duration: 2.1, ease: 82 },
                { id: 'kf3', label: 'Plano 3', pos: { x: 0, y: -180, z: -650 }, poi: { x: 0, y: 0, z: 1800 }, roll: 0, focalLength: 55, duration: 2.2, ease: 86 }
            ]
        },
        {
            id: 'cine-dutch-tension',
            name: 'Dutch Tilt Tension',
            category: 'Documental',
            builtin: true,
            description: 'Inclinación holandesa progresiva con teleobjetivo 70mm ideal para suspenso e investigación.',
            rig: { mode: 'overlapping', overlap: 0.45, focalLength: 70, dofEnabled: true, dofMode: 'auto', aperture: 95, blurLevel: 100, shakeEnabled: true, shakeAmp: 7, shakeFreq: 0.42 },
            keyframes: [
                { id: 'kf1', label: 'Calma', pos: { x: -240, y: -40, z: -3800 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 70, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Tensión', pos: { x: 180, y: 60, z: -3100 }, poi: { x: 40, y: -20, z: 0 }, roll: 6.5, focalLength: 78, duration: 3.0, ease: 86 },
                { id: 'kf3', label: 'Clímax', pos: { x: 260, y: 90, z: -2750 }, poi: { x: 50, y: -30, z: 0 }, roll: 9, focalLength: 85, duration: 2.5, ease: 88 }
            ]
        },
        {
            id: 'cine-crash-zoom',
            name: 'Crash Zoom Impact',
            category: 'Acción',
            builtin: true,
            description: 'Acercamiento explosivo con desaceleración ultra-suave para golpes de guion o títulos.',
            rig: { mode: 'overlapping', overlap: 0.3, focalLength: 35, dofEnabled: true, dofMode: 'auto', aperture: 55, blurLevel: 80, shakeEnabled: true, shakeAmp: 12, shakeFreq: 1.2 },
            keyframes: [
                { id: 'kf1', label: 'Lejos', pos: { x: 0, y: 0, z: -4200 }, poi: { x: 0, y: 0, z: 0 }, roll: -4, focalLength: 35, duration: 0, ease: 92 },
                { id: 'kf2', label: 'Impacto', pos: { x: 0, y: 0, z: -1550 }, poi: { x: 0, y: 0, z: 0 }, roll: 1.5, focalLength: 55, duration: 0.75, ease: 95 },
                { id: 'kf3', label: 'Respiración', pos: { x: 0, y: 0, z: -1400 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 55, duration: 1.8, ease: 82 }
            ]
        },
        {
            id: 'cine-ui-showcase',
            name: 'SaaS / UI Isométrico',
            category: 'Producto',
            builtin: true,
            description: 'Ángulo elegante de 3/4 con lente 85mm comprimido para interfaces, tarjetas y dashboards.',
            rig: { mode: 'overlapping', overlap: 0.5, focalLength: 85, dofEnabled: true, dofMode: 'auto', aperture: 90, blurLevel: 90, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Vista 3/4 Izq', pos: { x: -1650, y: -950, z: -3800 }, poi: { x: -120, y: 40, z: 0 }, roll: -3, focalLength: 85, duration: 0, ease: 84 },
                { id: 'kf2', label: 'Detalle Centro', pos: { x: 450, y: -320, z: -3150 }, poi: { x: 80, y: 0, z: 0 }, roll: 1.5, focalLength: 85, duration: 2.5, ease: 86 },
                { id: 'kf3', label: 'Plano Frontal', pos: { x: 0, y: 0, z: -4400 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 85, duration: 2.4, ease: 88 }
            ]
        },
        {
            id: 'cine-rack-focus',
            name: 'Rack Focus Shift',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Cámara casi estática mientras el Punto de Interés (POI) salta entre primer plano y fondo.',
            rig: { mode: 'overlapping', overlap: 0.35, focalLength: 85, dofEnabled: true, dofMode: 'auto', aperture: 150, blurLevel: 120, shakeEnabled: true, shakeAmp: 3, shakeFreq: 0.25 },
            keyframes: [
                { id: 'kf1', label: 'Foco Cercano', pos: { x: -120, y: -40, z: -3200 }, poi: { x: -200, y: 0, z: -200 }, roll: 0, focalLength: 85, duration: 0, ease: 84 },
                { id: 'kf2', label: 'Foco Medio', pos: { x: 0, y: -20, z: -3150 }, poi: { x: 0, y: 0, z: 500 }, roll: 0, focalLength: 85, duration: 1.8, ease: 86 },
                { id: 'kf3', label: 'Foco Fondo', pos: { x: 120, y: 0, z: -3100 }, poi: { x: 220, y: 0, z: 1300 }, roll: 0, focalLength: 85, duration: 1.9, ease: 86 }
            ]
        },
        {
            id: 'cine-weightless-float',
            name: 'Weightless Float',
            category: 'Documental',
            builtin: true,
            description: 'Flotación ingrávida en curva en S muy sutil, perfecta para fondos narrativos largos.',
            rig: { mode: 'overlapping', overlap: 0.65, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 50, blurLevel: 70, shakeEnabled: true, shakeAmp: 4, shakeFreq: 0.2 },
            keyframes: [
                { id: 'kf1', label: 'Flote 1', pos: { x: -260, y: -120, z: -2750 }, poi: { x: 0, y: 0, z: 0 }, roll: -1, focalLength: 50, duration: 0, ease: 78 },
                { id: 'kf2', label: 'Flote 2', pos: { x: 220, y: 110, z: -2500 }, poi: { x: 40, y: -20, z: 0 }, roll: 1.2, focalLength: 50, duration: 3.2, ease: 78 },
                { id: 'kf3', label: 'Flote 3', pos: { x: -140, y: 60, z: -2350 }, poi: { x: -20, y: 20, z: 0 }, roll: -0.6, focalLength: 50, duration: 3.2, ease: 80 }
            ]
        },
        {
            id: 'cine-spiral-ascent',
            name: 'Spiral Ascent',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Ascenso helicoidal envolviendo la escena desde ángulo bajo hasta vista elevada.',
            rig: { mode: 'overlapping', overlap: 0.58, focalLength: 40, dofEnabled: true, dofMode: 'auto', aperture: 70, blurLevel: 85, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Base Izq', pos: { x: -1200, y: 550, z: -2100 }, poi: { x: 0, y: 0, z: 0 }, roll: -3, focalLength: 40, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Frente Medio', pos: { x: 0, y: -150, z: -2500 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 45, duration: 2.2, ease: 82 },
                { id: 'kf3', label: 'Cima Der', pos: { x: 1150, y: -950, z: -2000 }, poi: { x: 0, y: 0, z: 0 }, roll: 3, focalLength: 50, duration: 2.4, ease: 86 }
            ]
        },
        {
            id: 'cine-z-drop-transition',
            name: 'Z-Drop Warp Transition',
            category: 'Transición',
            builtin: true,
            description: 'Atraviesa el eje Z a alta velocidad con angular 24mm para transiciones entre escenas.',
            rig: { mode: 'overlapping', overlap: 0.4, focalLength: 24, dofEnabled: false, dofMode: 'auto', aperture: 40, blurLevel: 60, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.5 },
            keyframes: [
                { id: 'kf1', label: 'Entrada', pos: { x: 0, y: 0, z: -3200 }, poi: { x: 0, y: 0, z: 0 }, roll: 0, focalLength: 24, duration: 0, ease: 88 },
                { id: 'kf2', label: 'Aceleración', pos: { x: 0, y: 0, z: -900 }, poi: { x: 0, y: 0, z: 1200 }, roll: 12, focalLength: 20, duration: 0.85, ease: 92 },
                { id: 'kf3', label: 'Salida', pos: { x: 0, y: 0, z: 950 }, poi: { x: 0, y: 0, z: 2600 }, roll: 0, focalLength: 35, duration: 1.0, ease: 88 }
            ]
        },
        {
            id: 'cine-vertical-scroll',
            name: 'Vertical Editorial Scroll',
            category: 'Mograph',
            builtin: true,
            description: 'Desplazamiento vertical suave de arriba hacia abajo, ideal para líneas de tiempo o infografías.',
            rig: { mode: 'overlapping', overlap: 0.45, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 60, blurLevel: 80, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Superior', pos: { x: 0, y: -950, z: -2450 }, poi: { x: 0, y: -850, z: 0 }, roll: 0, focalLength: 50, duration: 0, ease: 82 },
                { id: 'kf2', label: 'Centro', pos: { x: 120, y: 0, z: -2250 }, poi: { x: 0, y: 0, z: 0 }, roll: 0.8, focalLength: 50, duration: 2.3, ease: 82 },
                { id: 'kf3', label: 'Inferior', pos: { x: 0, y: 950, z: -2450 }, poi: { x: 0, y: 850, z: 0 }, roll: 0, focalLength: 50, duration: 2.4, ease: 86 }
            ]
        }
    ];


    BUILTIN_PRESETS = BUILTIN_PRESETS.concat([
        {
            id: 'cine-suspense-creep',
            name: 'Suspense Slow Creep',
            category: 'Documental',
            builtin: true,
            description: 'Acercamiento casi imperceptible con teleobjetivo 85mm y leve inclinación oscura.',
            rig: { mode: 'overlapping', overlap: 0.5, focalLength: 85, dofEnabled: true, dofMode: 'auto', aperture: 110, blurLevel: 100, shakeEnabled: true, shakeAmp: 3, shakeFreq: 0.22 },
            keyframes: [
                { id: 'kf1', label: 'Tensión', pos: { x: -160, y: 20, z: -4600 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -1.5, focalLength: 85, duration: 0, ease: 78, curve: [0.65,0,0.35,1] },
                { id: 'kf2', label: 'Presión', pos: { x: 90, y: -15, z: -3450 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 2.2, focalLength: 95, duration: 5.0, ease: 84, curve: [0.65,0,0.35,1] }
            ]
        },
        {
            id: 'cine-drone-reveal',
            name: 'Aerial Drone Pull-Back',
            category: 'Cinematográfico',
            builtin: true,
            description: 'Retroceso ascendente en gran angular 24mm revelando toda la escena 3D.',
            rig: { mode: 'overlapping', overlap: 0.52, focalLength: 24, dofEnabled: true, dofMode: 'auto', aperture: 50, blurLevel: 70, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Detalle', pos: { x: 0, y: -80, z: -1250 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 28, duration: 0, ease: 84, curve: [0.65,0,0.35,1] },
                { id: 'kf2', label: 'Ascenso', pos: { x: 420, y: -780, z: -2600 }, poi: { x: 0, y: 40, z: 200 }, rotX: 0, rotY: 0, roll: 1.5, focalLength: 24, duration: 2.6, ease: 82, curve: [0.65,0,0.35,1] },
                { id: 'kf3', label: 'Panorámica', pos: { x: 860, y: -1650, z: -4200 }, poi: { x: 0, y: 80, z: 450 }, rotX: 0, rotY: 0, roll: 0, focalLength: 24, duration: 2.8, ease: 86, curve: [0.65,0,0.35,1] }
            ]
        },
        {
            id: 'cine-saas-hero-glide',
            name: 'SaaS Hero 3D Glide',
            category: 'Producto',
            builtin: true,
            description: 'Deslizamiento suave sobre tarjetas UI flotantes con ángulo limpio y DOF de estudio.',
            rig: { mode: 'overlapping', overlap: 0.55, focalLength: 65, dofEnabled: true, dofMode: 'auto', aperture: 85, blurLevel: 90, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Angulo UI', pos: { x: -1150, y: 420, z: -2900 }, poi: { x: -120, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -2.5, focalLength: 65, duration: 0, ease: 84, curve: [0.65,0,0.35,1] },
                { id: 'kf2', label: 'Centro', pos: { x: 120, y: -120, z: -2650 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0.8, focalLength: 65, duration: 2.4, ease: 82, curve: [0.65,0,0.35,1] },
                { id: 'kf3', label: 'Showcase', pos: { x: 780, y: -260, z: -3250 }, poi: { x: 80, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 70, duration: 2.5, ease: 88, curve: [0.65,0,0.35,1] }
            ]
        },
        {
            id: 'cine-whip-up',
            name: 'Whip-Up Vertical Cut',
            category: 'Transición',
            builtin: true,
            description: 'Barrido vertical ascendente rápido ideal para transiciones entre capítulos o títulos.',
            rig: { mode: 'overlapping', overlap: 0.32, focalLength: 45, dofEnabled: false, dofMode: 'auto', aperture: 40, blurLevel: 60, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.5 },
            keyframes: [
                { id: 'kf1', label: 'Abajo', pos: { x: 0, y: 1450, z: -2400 }, poi: { x: 0, y: 1450, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 45, duration: 0, ease: 92, curve: [0.82,0,0.18,1] },
                { id: 'kf2', label: 'Cruce', pos: { x: 0, y: 0, z: -2850 }, poi: { x: 0, y: 0, z: 0 }, rotX: -6, rotY: 0, roll: 0, focalLength: 38, duration: 0.8, ease: 94, curve: [0.82,0,0.18,1] },
                { id: 'kf3', label: 'Arriba', pos: { x: 0, y: -1450, z: -2400 }, poi: { x: 0, y: -1450, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 45, duration: 0.9, ease: 90, curve: [0.82,0,0.18,1] }
            ]
        },
        {
            id: 'cine-handheld-doc',
            name: 'Documentary Handheld',
            category: 'Documental',
            builtin: true,
            description: 'Movimiento humano sutil con micro-shake orgánico y paneo suave tipo cámara al hombro.',
            rig: { mode: 'overlapping', overlap: 0.6, focalLength: 50, dofEnabled: true, dofMode: 'auto', aperture: 75, blurLevel: 85, shakeEnabled: true, shakeAmp: 11, shakeFreq: 0.55 },
            keyframes: [
                { id: 'kf1', label: 'Respira 1', pos: { x: -220, y: 40, z: -2550 }, poi: { x: -40, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -0.8, focalLength: 50, duration: 0, ease: 76, curve: [0.42,0,0.58,1] },
                { id: 'kf2', label: 'Respira 2', pos: { x: 190, y: -55, z: -2280 }, poi: { x: 35, y: -10, z: 0 }, rotX: 0, rotY: 0, roll: 1.1, focalLength: 52, duration: 3.4, ease: 78, curve: [0.42,0,0.58,1] }
            ]
        },
        {
            id: 'cine-barrel-roll',
            name: 'Kinetic Barrel Roll',
            category: 'Acción',
            builtin: true,
            description: 'Acercamiento energético con giro de roll de 180°/360° para ediciones dinámicas.',
            rig: { mode: 'overlapping', overlap: 0.42, focalLength: 32, dofEnabled: false, dofMode: 'auto', aperture: 50, blurLevel: 65, shakeEnabled: true, shakeAmp: 9, shakeFreq: 0.9 },
            keyframes: [
                { id: 'kf1', label: 'Inicio', pos: { x: 0, y: 0, z: -3100 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 32, duration: 0, ease: 88, curve: [0.76,0,0.24,1] },
                { id: 'kf2', label: 'Giro', pos: { x: 0, y: 0, z: -1750 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 180, focalLength: 28, duration: 1.4, ease: 90, curve: [0.76,0,0.24,1] },
                { id: 'kf3', label: 'Aterrizaje', pos: { x: 0, y: 0, z: -2250 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 360, focalLength: 38, duration: 1.5, ease: 88, curve: [0.16,1,0.3,1] }
            ]
        },
        {
            id: 'cine-pendulum-sway',
            name: 'Pendulum Parallax Sway',
            category: 'Mograph',
            builtin: true,
            description: 'Oscilación pendular elegante izquierda-derecha ideal para pantallas divididas o títulos.',
            rig: { mode: 'overlapping', overlap: 0.65, focalLength: 55, dofEnabled: true, dofMode: 'auto', aperture: 65, blurLevel: 80, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Izq', pos: { x: -640, y: -90, z: -2750 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -2, focalLength: 55, duration: 0, ease: 80, curve: [0.65,0,0.35,1] },
                { id: 'kf2', label: 'Der', pos: { x: 640, y: -90, z: -2750 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 2, focalLength: 55, duration: 2.8, ease: 80, curve: [0.65,0,0.35,1] },
                { id: 'kf3', label: 'Retorno', pos: { x: -520, y: -40, z: -2550 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -1.5, focalLength: 55, duration: 2.8, ease: 82, curve: [0.65,0,0.35,1] }
            ]
        },
        {
            id: 'cine-macro-inspect',
            name: 'Macro Detail Orbit',
            category: 'Producto',
            builtin: true,
            description: 'Acercamiento macro con lente 100mm y bokeh pronunciado recorriendo un detalle.',
            rig: { mode: 'overlapping', overlap: 0.5, focalLength: 100, dofEnabled: true, dofMode: 'auto', aperture: 145, blurLevel: 120, shakeEnabled: false, shakeAmp: 0, shakeFreq: 0.3 },
            keyframes: [
                { id: 'kf1', label: 'Macro A', pos: { x: -580, y: -220, z: -3600 }, poi: { x: -140, y: -40, z: 0 }, rotX: 0, rotY: 0, roll: -1.5, focalLength: 100, duration: 0, ease: 84, curve: [0.65,0,0.35,1] },
                { id: 'kf2', label: 'Macro B', pos: { x: 520, y: 180, z: -3300 }, poi: { x: 120, y: 40, z: 0 }, rotX: 0, rotY: 0, roll: 1.5, focalLength: 105, duration: 3.2, ease: 86, curve: [0.65,0,0.35,1] }
            ]
        }
    ]);

    global.ANDROMEDA_BUILTIN_PRESETS = BUILTIN_PRESETS;
})(window);

/**
 * Andromeda Stage v9.0 — 12 Layer Animation Presets & 12 Curve Lab Presets
 */
(function (global) {
    'use strict';

    global.ANDROMEDA_LAYER_PRESETS = [
        { id: 'none', name: 'Sin Animación', category: 'Estático' },
        { id: 'fade_slide_up', name: 'Fade + Slide Up', category: 'Entrada' },
        { id: 'fade_slide_left', name: 'Fade + Slide Left', category: 'Entrada' },
        { id: 'pop_elastic', name: 'Pop-In Elástico', category: 'Entrada' },
        { id: 'flip_3d_y', name: '3D Flip Reveal (Y)', category: '3D' },
        { id: 'flip_3d_x', name: '3D Hinge Fold (X)', category: '3D' },
        { id: 'z_swoop', name: 'Z-Depth Swoop', category: '3D' },
        { id: 'z_drop_in', name: 'Z-Drop From Front', category: '3D' },
        { id: 'zoom_in_fade', name: 'Zoom-In Suave', category: 'Entrada' },
        { id: 'blur_scale_in', name: 'Cinematic Scale Reveal', category: 'Entrada' },
        { id: 'float_loop', name: 'Flotación Orgánica', category: 'Loop' },
        { id: 'glitch_snap', name: 'Glitch / Snap In', category: 'Dinámico' }
    ];
})(window);
