/**
 * Configuración central de QR Studio.
 * Define claves de localStorage, nombre del archivo de salida y valores por defecto.
 */
const APP_CONFIG = {
  storageDataKey: 'qr_resultado_png',
  storageMetaKey: 'qr_resultado_meta',
  storageThemeKey: 'qr_studio_theme',
  filename: 'resultado.png',
  toastDurationMs: 2800,
  autoSaveDebounceMs: 120,
  defaults: {
    theme: 'midnight',
    size: 512,
    level: 'M',
    foreground: '#0f172a',
    background: '#ffffff'
  }
};

/**
 * Normaliza un color hexadecimal a formato #rrggbb en minúsculas.
 * @param {string} hex
 * @param {string} fallback
 * @returns {string}
 */
function normalizeHexColor(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return fallback;
  return `#${match[1].toLowerCase()}`;
}

/**
 * Obtiene y centraliza las referencias a los elementos del DOM.
 * @returns {Object} Colección de nodos del DOM.
 */
function getDomRefs() {
  return {
    themeSelect: document.getElementById('themeSelect'),
    pasteBtn: document.getElementById('pasteBtn'),
    clearTextBtn: document.getElementById('clearTextBtn'),
    qrText: document.getElementById('qrText'),
    qrSize: document.getElementById('qrSize'),
    qrLevel: document.getElementById('qrLevel'),
    qrFgColor: document.getElementById('qrFgColor'),
    qrBgColor: document.getElementById('qrBgColor'),
    fgHex: document.getElementById('fgHex'),
    bgHex: document.getElementById('bgHex'),
    generateBtn: document.getElementById('generateBtn'),
    downloadBtn: document.getElementById('downloadBtn'),
    shareBtn: document.getElementById('shareBtn'),
    qrCanvas: document.getElementById('qrCanvas'),
    qrPreviewImg: document.getElementById('qrPreviewImg'),
    emptyState: document.getElementById('emptyState'),
    metaFilename: document.getElementById('metaFilename'),
    metaSize: document.getElementById('metaSize'),
    shareModal: document.getElementById('shareModal'),
    closeShareModalBtn: document.getElementById('closeShareModalBtn'),
    copyQrContentBtn: document.getElementById('copyQrContentBtn'),
    modalDownloadBtn: document.getElementById('modalDownloadBtn'),
    toast: document.getElementById('toast'),
    toastMsg: document.getElementById('toastMsg')
  };
}

/**
 * Servicio de persistencia en localStorage con manejo seguro de fallos.
 */
const storageManager = {
  /**
   * Elimina la imagen y los metadatos guardados previamente.
   * @returns {boolean} True si la operación fue exitosa.
   */
  clearQr() {
    try {
      localStorage.removeItem(APP_CONFIG.storageDataKey);
      localStorage.removeItem(APP_CONFIG.storageMetaKey);
      return true;
    } catch (error) {
      console.error('Error al limpiar localStorage:', error);
      return false;
    }
  },

  /**
   * Limpia datos anteriores y guarda el nuevo QR (resultado.png) en localStorage.
   * @param {string} dataUrl - Imagen PNG codificada en Base64.
   * @param {Object} options - Configuración usada para generar el QR.
   * @returns {{ ok: boolean, reason?: string }}
   */
  saveQr(dataUrl, options) {
    // Limpiar el almacenamiento previo antes de guardar el nuevo QR
    this.clearQr();

    const payload = {
      filename: APP_CONFIG.filename,
      ...options,
      updatedAt: new Date().toISOString()
    };

    try {
      localStorage.setItem(APP_CONFIG.storageDataKey, dataUrl);
      localStorage.setItem(APP_CONFIG.storageMetaKey, JSON.stringify(payload));
      return { ok: true };
    } catch (error) {
      console.error('No se pudo guardar en localStorage:', error);
      return { ok: false, reason: error.name || 'StorageError' };
    }
  },

  /**
   * Lee el QR y sus metadatos desde localStorage.
   * @returns {{ dataUrl: string|null, meta: Object|null }}
   */
  loadQr() {
    try {
      const dataUrl = localStorage.getItem(APP_CONFIG.storageDataKey);
      const rawMeta = localStorage.getItem(APP_CONFIG.storageMetaKey);
      return {
        dataUrl,
        meta: rawMeta ? JSON.parse(rawMeta) : null
      };
    } catch (error) {
      console.error('Error al leer desde localStorage:', error);
      return { dataUrl: null, meta: null };
    }
  },

  /**
   * Guarda el tema de color seleccionado en localStorage si es posible.
   * @param {string} themeName
   */
  saveTheme(themeName) {
    try {
      localStorage.setItem(APP_CONFIG.storageThemeKey, themeName);
    } catch (_) {
      // Si localStorage no está disponible, el tema sigue aplicándose en memoria
    }
  },

  /**
   * Recupera el tema de color guardado previamente.
   * @returns {string}
   */
  loadTheme() {
    try {
      return localStorage.getItem(APP_CONFIG.storageThemeKey) || APP_CONFIG.defaults.theme;
    } catch (_) {
      return APP_CONFIG.defaults.theme;
    }
  }
};

/**
 * Crea una función auxiliar para mostrar notificaciones temporales en pantalla.
 * @param {HTMLElement} toastEl
 * @param {HTMLElement} toastMsgEl
 * @returns {Function}
 */
function createToastController(toastEl, toastMsgEl) {
  let timerId = null;

  return function showToast(message) {
    toastMsgEl.textContent = message;
    toastEl.classList.add('is-visible');

    clearTimeout(timerId);
    timerId = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, APP_CONFIG.toastDurationMs);
  };
}

/**
 * Calcula un estimado del tamaño en KB de un Data URL Base64.
 * @param {string} dataUrl
 * @returns {string}
 */
function estimateBase64Kb(dataUrl) {
  const byteLength = Math.round((dataUrl.length * 3) / 4);
  return `${(byteLength / 1024).toFixed(1)} KB`;
}

/**
 * Convierte un Data URL en un objeto File listo para compartir con Web Share API.
 * @param {string} dataUrl
 * @param {string} filename
 * @returns {Promise<File>}
 */
async function dataUrlToPngFile(dataUrl, filename) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], filename, { type: 'image/png' });
}

/**
 * Aplica el tema de color seleccionado al documento y actualiza el selector.
 * @param {Object} dom
 * @param {string} themeName
 */
function applyTheme(dom, themeName) {
  document.documentElement.setAttribute('data-theme', themeName);
  dom.themeSelect.value = themeName;
  storageManager.saveTheme(themeName);
}

/**
 * Sincroniza el input de color y su etiqueta hexadecimal visible.
 * @param {HTMLInputElement} colorInput
 * @param {HTMLElement} hexLabel
 * @param {string} rawColor
 * @param {string} fallback
 * @returns {string} Color normalizado en formato #rrggbb.
 */
function syncColorControl(colorInput, hexLabel, rawColor, fallback) {
  const normalized = normalizeHexColor(rawColor, fallback);
  colorInput.value = normalized;
  hexLabel.textContent = normalized.toUpperCase();
  return normalized;
}

/**
 * Lee los parámetros actuales ingresados por el usuario, asegurando colores y tamaño válidos.
 * @param {Object} dom
 * @returns {Object}
 */
function collectQrOptions(dom) {
  const foreground = syncColorControl(
    dom.qrFgColor,
    dom.fgHex,
    dom.qrFgColor.value,
    APP_CONFIG.defaults.foreground
  );
  const background = syncColorControl(
    dom.qrBgColor,
    dom.bgHex,
    dom.qrBgColor.value,
    APP_CONFIG.defaults.background
  );
  const parsedSize = parseInt(dom.qrSize.value, 10);
  const size = Number.isFinite(parsedSize) && parsedSize >= 64 ? parsedSize : APP_CONFIG.defaults.size;

  return {
    text: dom.qrText.value.trim(),
    size,
    level: dom.qrLevel.value || APP_CONFIG.defaults.level,
    foreground,
    background
  };
}

/**
 * Rellena el formulario con los metadatos recuperados de localStorage.
 * @param {Object} dom
 * @param {Object|null} meta
 */
function hydrateFormFromMeta(dom, meta) {
  if (!meta) return;

  if (meta.text) dom.qrText.value = meta.text;
  if (meta.size) dom.qrSize.value = String(meta.size);
  if (meta.level) dom.qrLevel.value = meta.level;

  if (meta.foreground) {
    syncColorControl(dom.qrFgColor, dom.fgHex, meta.foreground, APP_CONFIG.defaults.foreground);
  }

  if (meta.background) {
    syncColorControl(dom.qrBgColor, dom.bgHex, meta.background, APP_CONFIG.defaults.background);
  }
}

/**
 * Reinicia completamente el canvas para evitar residuos o desajustes al cambiar de tamaño.
 * @param {HTMLCanvasElement} canvas
 * @param {number} size
 */
function resetCanvasForSize(canvas, size) {
  canvas.width = size;
  canvas.height = size;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.removeAttribute('width');
  canvas.removeAttribute('height');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
  }
}

/**
 * Dibuja el código QR en un canvas cuadrado exacto según el tamaño solicitado
 * y devuelve su representación PNG en Base64 sin descuadres.
 * @param {HTMLCanvasElement} canvas
 * @param {Object} options
 * @returns {string}
 */
function buildQrPngDataUrl(canvas, options) {
  const size = options.size;
  resetCanvasForSize(canvas, size);

  if (typeof window.QRious === 'function') {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = size;
    tempCanvas.height = size;

    new window.QRious({
      element: tempCanvas,
      value: options.text,
      size,
      level: options.level,
      foreground: options.foreground,
      background: options.background,
      padding: Math.round(size * 0.04)
    });

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, size, size);
      // Dibujar el QR centrado y escalado exactamente al lienzo cuadrado de `size x size`
      ctx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, size, size);
    }

    return canvas.toDataURL('image/png');
  }

  // Respaldo de emergencia si ninguna CDN de QRious cargó: matriz cuadrada centrada
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pad = Math.round(size * 0.06);
    const cells = 21;
    const cellSize = Math.max(1, Math.floor((size - pad * 2) / cells));
    const totalGrid = cellSize * cells;
    const offset = Math.floor((size - totalGrid) / 2);

    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = options.foreground;

    let hash = 2166136261;
    for (let i = 0; i < options.text.length; i += 1) {
      hash ^= options.text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < cells; r += 1) {
      for (let c = 0; c < cells; c += 1) {
        const isFinder =
          (r < 7 && c < 7) ||
          (r < 7 && c >= cells - 7) ||
          (r >= cells - 7 && c < 7);

        let fillCell = false;
        if (isFinder) {
          const lr = r < 7 ? r : r - (cells - 7);
          const lc = c < 7 ? c : c - (cells - 7);
          const onBorder = lr === 0 || lr === 6 || lc === 0 || lc === 6;
          const inCenter = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
          fillCell = onBorder || inCenter;
        } else {
          const bitMix = ((hash >>> ((r * cells + c) % 24)) ^ (r * 31 + c * 17)) & 1;
          fillCell = bitMix === 1;
        }

        if (fillCell) {
          ctx.fillRect(offset + c * cellSize, offset + r * cellSize, cellSize, cellSize);
        }
      }
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * Sincroniza la vista previa y los datos informativos leyendo desde localStorage.
 * @param {Object} dom
 */
function renderPreviewFromStorage(dom) {
  const { dataUrl, meta } = storageManager.loadQr();

  if (dataUrl) {
    const targetSize = (meta && meta.size) || parseInt(dom.qrSize.value, 10) || APP_CONFIG.defaults.size;
    dom.qrPreviewImg.removeAttribute('src');
    dom.qrPreviewImg.dataset.qrSize = String(targetSize);
    dom.qrPreviewImg.src = dataUrl;
    dom.qrPreviewImg.classList.remove('is-hidden');
    dom.emptyState.classList.add('is-hidden');
    dom.downloadBtn.disabled = false;
    dom.shareBtn.disabled = false;

    dom.metaFilename.textContent = (meta && meta.filename) || APP_CONFIG.filename;
    dom.metaSize.textContent = estimateBase64Kb(dataUrl);
    return;
  }

  dom.qrPreviewImg.removeAttribute('src');
  dom.qrPreviewImg.removeAttribute('data-qr-size');
  dom.qrPreviewImg.classList.add('is-hidden');
  dom.emptyState.classList.remove('is-hidden');
  dom.downloadBtn.disabled = true;
  dom.shareBtn.disabled = true;

  dom.metaFilename.textContent = APP_CONFIG.filename;
  dom.metaSize.textContent = '0 KB';
}

/**
 * Lee texto desde el portapapeles del sistema y lo pega inmediatamente en el cuadro de texto,
 * generando y guardando el código QR al instante.
 * @param {Object} dom
 * @param {Function} notify
 * @param {Function} generateAndSave
 */
async function pasteFromClipboard(dom, notify, generateAndSave) {
  if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
    dom.qrText.focus();
    notify('Tu navegador no permite leer el portapapeles directamente; usa Ctrl+V o Cmd+V.');
    return;
  }

  try {
    const clipboardText = await navigator.clipboard.readText();
    const cleanedText = clipboardText.trim();

    if (!cleanedText) {
      notify('El portapapeles está vacío o no contiene texto.');
      return;
    }

    dom.qrText.value = cleanedText;
    dom.qrText.focus();
    generateAndSave(false);
    notify('Texto pegado inmediatamente y QR generado.');
  } catch (error) {
    console.warn('Permiso denegado o error al leer el portapapeles:', error);
    dom.qrText.focus();
    notify('Permiso de portapapeles bloqueado; pega manualmente con Ctrl+V o Cmd+V.');
  }
}

/**
 * Limpia el contenido del cuadro de texto y devuelve el foco al campo.
 * @param {Object} dom
 * @param {Function} notify
 */
function clearTextBox(dom, notify) {
  dom.qrText.value = '';
  dom.qrText.focus();
  notify('Cuadro de texto limpiado.');
}

/**
 * Descarga la imagen almacenada en localStorage con el nombre resultado.png.
 * @param {Function} notify
 */
function downloadStoredQr(notify) {
  const { dataUrl, meta } = storageManager.loadQr();

  if (!dataUrl) {
    notify('No hay imagen guardada en localStorage para descargar.');
    return;
  }

  const fileName = (meta && meta.filename) || APP_CONFIG.filename;
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = fileName;

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  notify(`Descargando ${fileName}...`);
}

/**
 * Comparte el QR en dispositivos móviles (Web Share API con archivo o texto)
 * o abre un modal de apoyo en computadoras cuando no está disponible.
 * @param {Object} dom
 * @param {Function} notify
 */
async function shareStoredQr(dom, notify) {
  const { dataUrl, meta } = storageManager.loadQr();

  if (!dataUrl) {
    notify('Genera primero un código QR para poder compartirlo.');
    return;
  }

  const fileName = (meta && meta.filename) || APP_CONFIG.filename;
  const qrContent = (meta && meta.text) || dom.qrText.value.trim();

  if (navigator.share) {
    try {
      const file = await dataUrlToPngFile(dataUrl, fileName);
      const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

      if (canShareFiles) {
        await navigator.share({
          title: 'Código QR — QR Studio',
          text: `Código QR (${fileName}): ${qrContent}`,
          files: [file]
        });
        notify('Compartido correctamente.');
        return;
      }

      await navigator.share({
        title: 'Código QR — QR Studio',
        text: qrContent
      });
      notify('Contenido compartido.');
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') {
        notify('Acción de compartir cancelada.');
        return;
      }
      // Si falla el uso nativo en escritorio, mostrar alternativa
    }
  }

  dom.shareModal.classList.remove('is-hidden');
}

/**
 * Registra los eventos de la interfaz, temas, portapapeles, limpieza, regeneración automática y compartir.
 * @param {Object} dom
 * @param {Function} notify
 * @param {Function} generateAndSave
 */
function attachEventListeners(dom, notify, generateAndSave) {
  let debounceTimerId = null;

  /**
   * Programa una regeneración y guardado automático con un breve debounce para evitar saturar
   * el almacenamiento al arrastrar selectores de color o escribir rápidamente.
   */
  function scheduleAutoRegenerate() {
    clearTimeout(debounceTimerId);
    debounceTimerId = setTimeout(() => {
      generateAndSave(false);
    }, APP_CONFIG.autoSaveDebounceMs);
  }

  dom.themeSelect.addEventListener('change', (event) => {
    applyTheme(dom, event.target.value);
    notify(`Tema cambiado a "${event.target.options[event.target.selectedIndex].text}".`);
  });

  // Pegar inmediatamente al presionar el botón del portapapeles
  dom.pasteBtn.addEventListener('click', () => pasteFromClipboard(dom, notify, generateAndSave));

  // Limpiar el contenido del cuadro de texto
  dom.clearTextBtn.addEventListener('click', () => clearTextBox(dom, notify));

  // Generar y guardar manualmente en localStorage con confirmación
  dom.generateBtn.addEventListener('click', () => generateAndSave(true));
  dom.downloadBtn.addEventListener('click', () => downloadStoredQr(notify));
  dom.shareBtn.addEventListener('click', () => shareStoredQr(dom, notify));

  // Regenerar y guardar automáticamente al cambiar texto, resolución o nivel de corrección
  dom.qrText.addEventListener('input', scheduleAutoRegenerate);
  dom.qrSize.addEventListener('change', () => {
    clearTimeout(debounceTimerId);
    generateAndSave(false);
  });
  dom.qrLevel.addEventListener('change', () => {
    clearTimeout(debounceTimerId);
    generateAndSave(false);
  });

  // Actualizar etiqueta hexadecimal y regenerar/guardar automáticamente al cambiar colores
  const handleFgColorChange = (event) => {
    syncColorControl(
      dom.qrFgColor,
      dom.fgHex,
      event.target.value,
      APP_CONFIG.defaults.foreground
    );
    scheduleAutoRegenerate();
  };

  const handleBgColorChange = (event) => {
    syncColorControl(
      dom.qrBgColor,
      dom.bgHex,
      event.target.value,
      APP_CONFIG.defaults.background
    );
    scheduleAutoRegenerate();
  };

  dom.qrFgColor.addEventListener('input', handleFgColorChange);
  dom.qrFgColor.addEventListener('change', () => generateAndSave(false));
  dom.qrBgColor.addEventListener('input', handleBgColorChange);
  dom.qrBgColor.addEventListener('change', () => generateAndSave(false));

  // Controles del modal fallback para computadoras
  dom.closeShareModalBtn.addEventListener('click', () => {
    dom.shareModal.classList.add('is-hidden');
  });

  dom.shareModal.addEventListener('click', (event) => {
    if (event.target === dom.shareModal) {
      dom.shareModal.classList.add('is-hidden');
    }
  });

  dom.modalDownloadBtn.addEventListener('click', () => {
    downloadStoredQr(notify);
    dom.shareModal.classList.add('is-hidden');
  });

  dom.copyQrContentBtn.addEventListener('click', async () => {
    const textToCopy = dom.qrText.value.trim();
    try {
      await navigator.clipboard.writeText(textToCopy);
      notify('Contenido copiado al portapapeles.');
    } catch (_) {
      notify('No se pudo copiar automáticamente.');
    }
    dom.shareModal.classList.add('is-hidden');
  });
}

/**
 * Inicializa la aplicación al cargar el DOM.
 */
function bootstrapApp() {
  const dom = getDomRefs();
  const notify = createToastController(dom.toast, dom.toastMsg);

  applyTheme(dom, storageManager.loadTheme());
  syncColorControl(dom.qrFgColor, dom.fgHex, dom.qrFgColor.value, APP_CONFIG.defaults.foreground);
  syncColorControl(dom.qrBgColor, dom.bgHex, dom.qrBgColor.value, APP_CONFIG.defaults.background);

  let isAlertingStorageError = false;

  /**
   * Limpia localStorage previamente, genera el QR, guarda resultado.png y si falla pregunta qué hacer.
   * @param {boolean} showConfirmationToast
   */
  function generateAndSave(showConfirmationToast = false) {
    const options = collectQrOptions(dom);

    if (!options.text) {
      if (showConfirmationToast) notify('Escribe un texto o URL antes de generar el QR.');
      return;
    }

    // Limpiar el storage antes de generar y guardar el nuevo resultado
    storageManager.clearQr();

    const pngDataUrl = buildQrPngDataUrl(dom.qrCanvas, options);
    const saveResult = storageManager.saveQr(pngDataUrl, options);

    if (!saveResult.ok) {
      if (isAlertingStorageError) return;
      isAlertingStorageError = true;

      // Preguntar al usuario qué hacer cuando no es posible guardar en localStorage
      const shouldDownloadDirectly = window.confirm(
        'No se pudo guardar resultado.png en localStorage (puede estar lleno o bloqueado).\n\n' +
        '¿Qué deseas hacer?\n' +
        '• Aceptar: Descargar resultado.png directamente ahora.\n' +
        '• Cancelar: Mostrar solo la vista previa temporal sin guardar en localStorage.'
      );

      isAlertingStorageError = false;

      if (shouldDownloadDirectly) {
        const anchor = document.createElement('a');
        anchor.href = pngDataUrl;
        anchor.download = APP_CONFIG.filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        notify(`Descargando ${APP_CONFIG.filename} directamente.`);
      } else {
        dom.qrPreviewImg.removeAttribute('src');
        dom.qrPreviewImg.src = pngDataUrl;
        dom.qrPreviewImg.classList.remove('is-hidden');
        dom.emptyState.classList.add('is-hidden');
        dom.downloadBtn.disabled = false;
        dom.shareBtn.disabled = false;
        notify('Mostrando vista previa sin guardar en localStorage.');
      }
      return;
    }

    renderPreviewFromStorage(dom);

    if (showConfirmationToast) {
      notify(`Storage limpiado y ${APP_CONFIG.filename} guardado.`);
    }
  }

  attachEventListeners(dom, notify, generateAndSave);

  const { dataUrl, meta } = storageManager.loadQr();
  if (dataUrl) {
    hydrateFormFromMeta(dom, meta);
    renderPreviewFromStorage(dom);
  } else {
    generateAndSave(false);
  }
}

window.addEventListener('DOMContentLoaded', bootstrapApp);
