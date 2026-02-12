document.addEventListener('DOMContentLoaded', () => {
    const video = document.getElementById('video');
    const startBtn = document.getElementById('start-camera');
    const stopBtn = document.getElementById('stop-camera');
    const predictionsList = document.getElementById('predictions');

    let model = null;
    let stream = null;
    let classifyTimer = null;
    const INTERVAL_MS = 700; // intervalo entre clasificaciones

    // Carga el modelo MobileNet (usa la referencia incluida en index.html)
    async function loadModel() {
        try {
            model = await mobilenet.load();
            console.log('MobileNet cargado');
        } catch (err) {
            console.error('Error cargando MobileNet:', err);
        }
    }

    // Actualiza la lista de predicciones en el DOM
    function updatePredictions(predictions) {
        predictionsList.innerHTML = '';
        if (!predictions || predictions.length === 0) {
            const li = document.createElement('li');
            li.textContent = 'Sin predicciones';
            predictionsList.appendChild(li);
            return;
        }
        predictions.forEach(p => {
            const li = document.createElement('li');
            li.textContent = `${p.className} — ${(p.probability * 100).toFixed(2)}%`;
            predictionsList.appendChild(li);
        });
    }

    // Clasifica el frame actual del video
    async function classifyFrame() {
        if (!model || video.readyState < 2) return;
        try {
            const preds = await model.classify(video, 5);
            updatePredictions(preds);
        } catch (err) {
            console.error('Error clasificando frame:', err);
        }
    }

    // Inicia la cámara intentanto seleccionar la trasera en móviles
    async function startCamera() {
        startBtn.disabled = true;
        stopBtn.disabled = false;

        const constraintsPreferRear = {
            video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 640 },
                height: { ideal: 480 }
            },
            audio: false
        };

        try {
            stream = await navigator.mediaDevices.getUserMedia(constraintsPreferRear);
        } catch (err) {
            console.warn('No se pudo usar facingMode "environment", intentando fallback:', err);
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            } catch (err2) {
                console.error('No se pudo acceder a la cámara:', err2);
                startBtn.disabled = false;
                stopBtn.disabled = true;
                return;
            }
        }

        video.srcObject = stream;
        try {
            await video.play();
        } catch (err) {
            console.warn('Error al reproducir el video:', err);
        }

        // Comenzar el bucle de clasificación periódica
        if (!model) await loadModel();
        classifyFrame(); // clasificación inmediata
        classifyTimer = setInterval(classifyFrame, INTERVAL_MS);
    }

    // Detiene la cámara y la clasificación
    function stopCamera() {
        startBtn.disabled = false;
        stopBtn.disabled = true;

        if (classifyTimer) {
            clearInterval(classifyTimer);
            classifyTimer = null;
        }

        if (stream) {
            stream.getTracks().forEach(t => t.stop());
            stream = null;
        }

        video.pause();
        video.srcObject = null;
        updatePredictions([]);
    }

    // Botones
    startBtn.addEventListener('click', startCamera);
    stopBtn.addEventListener('click', stopCamera);

    // Cargar modelo en background para reducir latencia al iniciar cámara
    loadModel();
});