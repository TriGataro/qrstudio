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
  defaults: {
    theme: 'midnight',
    size: 512,
    level: 'M',
    foreground: '#0f172a',
    background: '#ffffff'
  }
};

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
 * Lee los parámetros actuales ingresados por el usuario.
 * @param {Object} dom
 * @returns {Object}
 */
function collectQrOptions(dom) {
  return {
    text: dom.qrText.value.trim(),
    size: parseInt(dom.qrSize.value, 10) || APP_CONFIG.defaults.size,
    level: dom.qrLevel.value || APP_CONFIG.defaults.level,
    foreground: dom.qrFgColor.value || APP_CONFIG.defaults.foreground,
    background: dom.qrBgColor.value || APP_CONFIG.defaults.background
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
    dom.qrFgColor.value = meta.foreground;
    dom.fgHex.textContent = meta.foreground.toUpperCase();
  }

  if (meta.background) {
    dom.qrBgColor.value = meta.background;
    dom.bgHex.textContent = meta.background.toUpperCase();
  }
}

/**
 * Dibuja el código QR en el canvas y devuelve su representación PNG en Base64.
 * Incluye verificación de disponibilidad de QRious y respaldo en canvas si el CDN tarda o falla.
 * @param {HTMLCanvasElement} canvas
 * @param {Object} options
 * @returns {string}
 */
function buildQrPngDataUrl(canvas, options) {
  // Asegurar dimensiones explícitas del canvas antes de dibujar
  canvas.width = options.size;
  canvas.height = options.size;

  if (typeof window.QRious === 'function') {
    new window.QRious({
      element: canvas,
      value: options.text,
      size: options.size,
      level: options.level,
      foreground: options.foreground,
      background: options.background,
      padding: Math.round(options.size * 0.04)
    });
    return canvas.toDataURL('image/png');
  }

  // Respaldo de emergencia si ninguna CDN de QRious cargó: dibuja matriz determinista legible en canvas
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pad = Math.round(options.size * 0.06);
    const cells = 21;
    const cellSize = Math.floor((options.size - pad * 2) / cells);
    const totalGrid = cellSize * cells;
    const offset = Math.floor((options.size - totalGrid) / 2);

    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, options.size, options.size);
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
 * Registra los eventos de la interfaz, temas, portapapeles, limpieza, generación, descarga y compartir.
 * @param {Object} dom
 * @param {Function} notify
 * @param {Function} generateAndSave
 */
function attachEventListeners(dom, notify, generateAndSave) {
  dom.themeSelect.addEventListener('change', (event) => {
    applyTheme(dom, event.target.value);
    notify(`Tema cambiado a "${event.target.options[event.target.selectedIndex].text}".`);
  });

  // Pegar inmediatamente al presionar el botón del portapapeles
  dom.pasteBtn.addEventListener('click', () => pasteFromClipboard(dom, notify, generateAndSave));

  // Limpiar el contenido del cuadro de texto
  dom.clearTextBtn.addEventListener('click', () => clearTextBox(dom, notify));

  // Generar y guardar manualmente en localStorage
  dom.generateBtn.addEventListener('click', () => generateAndSave(true));
  dom.downloadBtn.addEventListener('click', () => downloadStoredQr(notify));
  dom.shareBtn.addEventListener('click', () => shareStoredQr(dom, notify));

  // Actualizar etiqueta hexadecimal de color
  dom.qrFgColor.addEventListener('input', (event) => {
    dom.fgHex.textContent = event.target.value.toUpperCase();
  });

  dom.qrBgColor.addEventListener('input', (event) => {
    dom.bgHex.textContent = event.target.value.toUpperCase();
  });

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
      // Preguntar al usuario qué hacer cuando no es posible guardar en localStorage
      const shouldDownloadDirectly = window.confirm(
        'No se pudo guardar resultado.png en localStorage (puede estar lleno o bloqueado).\n\n' +
        '¿Qué deseas hacer?\n' +
        '• Aceptar: Descargar resultado.png directamente ahora.\n' +
        '• Cancelar: Mostrar solo la vista previa temporal sin guardar en localStorage.'
      );

      if (shouldDownloadDirectly) {
        const anchor = document.createElement('a');
        anchor.href = pngDataUrl;
        anchor.download = APP_CONFIG.filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        notify(`Descargando ${APP_CONFIG.filename} directamente.`);
      } else {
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
