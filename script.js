// Configuration et variables globales
const CONFIG = {
    maxFileSize: 50 * 1024 * 1024, // 50MB
    supportedFormats: {
        pdf: ['application/pdf'],
        excel: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'],
        word: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword']
    }
};

// Éléments DOM
const elements = {
    loadingScreen: document.getElementById('loading-screen'),
    welcomePopup: document.getElementById('welcome-popup'),
    closePopup: document.getElementById('close-popup'),
    startConverting: document.getElementById('start-converting'),
    themeSelect: document.getElementById('theme-select'),
    progressModal: document.getElementById('progress-modal'),
    progressTitle: document.getElementById('progress-title'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    
    // PDF to Excel
    pdfInput: document.getElementById('pdf-input'),
    pdfFileInfo: document.getElementById('pdf-file-info'),
    clearPdf: document.getElementById('clear-pdf'),
    convertPdf: document.getElementById('convert-pdf'),
    pdfStatus: document.getElementById('pdf-status'),
    
    // Excel to Word
    excelInput: document.getElementById('excel-input'),
    excelFileInfo: document.getElementById('excel-file-info'),
    clearExcel: document.getElementById('clear-excel'),
    convertExcel: document.getElementById('convert-excel'),
    excelStatus: document.getElementById('excel-status'),
    
    // Word to PDF
    wordInput: document.getElementById('word-input'),
    wordFileInfo: document.getElementById('word-file-info'),
    clearWord: document.getElementById('clear-word'),
    convertWord: document.getElementById('convert-word'),
    wordStatus: document.getElementById('word-status')
};

// Utilitaires
const utils = {
    // Formatage de la taille des fichiers
    formatFileSize: (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },
    
    // Validation des fichiers
    validateFile: (file, type) => {
        if (!file) return { valid: false, error: 'Aucun fichier sélectionné' };
        
        if (file.size > CONFIG.maxFileSize) {
            return { valid: false, error: `Le fichier est trop volumineux (max: ${utils.formatFileSize(CONFIG.maxFileSize)})` };
        }
        
        if (!CONFIG.supportedFormats[type].includes(file.type)) {
            return { valid: false, error: 'Format de fichier non supporté' };
        }
        
        return { valid: true };
    },
    
    // Affichage des messages de statut
    showStatus: (element, message, type = 'info') => {
        element.textContent = message;
        element.className = `status-message ${type}`;
    },
    
    // Gestion des erreurs
    handleError: (error, statusElement, operation) => {
        console.error(`Erreur lors de ${operation}:`, error);
        utils.showStatus(statusElement, `Erreur: ${error.message || 'Une erreur inattendue s\'est produite'}`, 'error');
        utils.hideProgress();
    },
    
    // Affichage de la progression
    showProgress: (title, text = 'Préparation...', progress = 0) => {
        elements.progressModal.classList.add('visible');
        elements.progressTitle.textContent = title;
        elements.progressText.textContent = text;
        elements.progressFill.style.width = `${progress}%`;
    },
    
    // Mise à jour de la progression
    updateProgress: (text, progress) => {
        elements.progressText.textContent = text;
        elements.progressFill.style.width = `${progress}%`;
    },
    
    // Masquage de la progression
    hideProgress: () => {
        elements.progressModal.classList.remove('visible');
    },
    
    // Téléchargement de fichier
    downloadFile: (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
};

// Gestionnaires d'événements pour les fichiers
const fileHandlers = {
    // Gestion générique des fichiers
    handleFileSelect: (input, infoElement, clearButton, convertButton) => {
        const file = input.files[0];
        const wrapper = input.closest('.file-input-wrapper');
        
        if (file) {
            // Afficher les informations du fichier
            infoElement.innerHTML = `
                <strong>📄 ${file.name}</strong><br>
                <span>Taille: ${utils.formatFileSize(file.size)}</span><br>
                <span>Type: ${file.type}</span>
            `;
            infoElement.classList.add('visible');
            wrapper.classList.add('has-file');
            convertButton.disabled = false;
            
            // Mettre à jour le texte du label
            const fileText = wrapper.querySelector('.file-text');
            fileText.textContent = file.name.length > 25 ? file.name.substring(0, 25) + '...' : file.name;
        }
    },
    
    // Suppression de fichier
    clearFile: (input, infoElement, clearButton, convertButton, statusElement) => {
        input.value = '';
        const wrapper = input.closest('.file-input-wrapper');
        const fileText = wrapper.querySelector('.file-text');
        
        infoElement.classList.remove('visible');
        wrapper.classList.remove('has-file');
        convertButton.disabled = true;
        statusElement.className = 'status-message';
        statusElement.textContent = '';
        
        // Remettre le texte original
        const inputId = input.id;
        if (inputId.includes('pdf')) {
            fileText.textContent = 'Sélectionner un PDF';
        } else if (inputId.includes('excel')) {
            fileText.textContent = 'Sélectionner un Excel';
        } else if (inputId.includes('word')) {
            fileText.textContent = 'Sélectionner un Word';
        }
    }
};

// Convertisseurs
const converters = {
    // Conversion PDF vers Excel
    pdfToExcel: async (file) => {
        utils.showProgress('Conversion PDF → Excel', 'Analyse avancée du PDF...', 10);
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            const numPages = pdf.numPages;
            
            const allSheets = [];
            
            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                utils.updateProgress(`Analyse page ${pageNum}/${numPages}...`, 20 + (pageNum / numPages) * 50);
                
                const page = await pdf.getPage(pageNum);
                const textContent = await page.getTextContent();
                
                if (textContent.items.length === 0) continue;
                
                const lines = pdfUtils.detectTables(textContent.items);
                const columnX = pdfUtils.detectColumns(lines);
                
                const pageData = [];
                const sortedY = Object.keys(lines).sort((a, b) => b - a);
                
                sortedY.forEach(y => {
                    const line = lines[y];
                    const row = new Array(columnX.length).fill('');
                    
                    line.forEach(item => {
                        // Trouver la colonne la plus proche
                        let closestCol = 0;
                        let minDistance = Math.abs(item.x - columnX[0]);
                        
                        for (let i = 1; i < columnX.length; i++) {
                            const distance = Math.abs(item.x - columnX[i]);
                            if (distance < minDistance) {
                                minDistance = distance;
                                closestCol = i;
                            }
                        }
                        
                        // Ajouter le texte à la cellule (concaténer si nécessaire)
                        if (row[closestCol]) {
                            row[closestCol] += ' ' + item.text;
                        } else {
                            row[closestCol] = item.text;
                        }
                    });
                    
                    // Ne pas ajouter des lignes complètement vides
                    if (row.some(cell => cell.trim() !== '')) {
                        pageData.push(row);
                    }
                });
                
                if (pageData.length > 0) {
                    allSheets.push({
                        name: `Page ${pageNum}`,
                        data: pageData
                    });
                }
            }
            
            utils.updateProgress('Création du fichier Excel...', 80);
            
            // Créer le classeur avec plusieurs feuilles si nécessaire
            const workbook = XLSX.utils.book_new();
            
            if (allSheets.length === 1) {
                // Une seule feuille
                const worksheet = XLSX.utils.aoa_to_sheet(allSheets[0].data);
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Données PDF');
            } else {
                // Plusieurs feuilles
                allSheets.forEach(sheet => {
                    const worksheet = XLSX.utils.aoa_to_sheet(sheet.data);
                    XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
                });
            }
            
            // Auto-ajustement des colonnes
            workbook.SheetNames.forEach(sheetName => {
                const worksheet = workbook.Sheets[sheetName];
                const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
                
                const colWidths = [];
                for (let col = range.s.c; col <= range.e.c; col++) {
                    let maxWidth = 10;
                    for (let row = range.s.r; row <= range.e.r; row++) {
                        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
                        const cell = worksheet[cellAddress];
                        if (cell && cell.v) {
                            maxWidth = Math.max(maxWidth, String(cell.v).length);
                        }
                    }
                    colWidths.push({ width: Math.min(maxWidth + 2, 50) });
                }
                worksheet['!cols'] = colWidths;
            });
            
            utils.updateProgress('Finalisation...', 95);
            
            const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([excelBuffer], { 
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
            });
            
            const originalName = file.name.replace(/\.[^/.]+$/, '');
            utils.downloadFile(blob, `${originalName}_converti.xlsx`);
            
            utils.hideProgress();
            utils.showStatus(elements.pdfStatus, '✅ PDF converti en Excel avec détection de structure!', 'success');
            
        } catch (error) {
            utils.handleError(error, elements.pdfStatus, 'la conversion PDF vers Excel');
        }
    },
    
    // Conversion Excel vers Word
    excelToWord: async (file) => {
        utils.showProgress('Conversion Excel → Word', 'Lecture du fichier Excel...', 10);
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            utils.updateProgress('Analyse du contenu...', 30);
            
            const workbook = XLSX.read(arrayBuffer, { type: 'array' });
            utils.updateProgress('Extraction des données...', 50);
            
            // Créer le document Word
            const sections = [];
            
            workbook.SheetNames.forEach((sheetName, sheetIndex) => {
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
                
                // Ajouter un titre pour chaque feuille
                sections.push(
                    new docx.Paragraph({
                        text: `Feuille: ${sheetName}`,
                        heading: docx.HeadingLevel.HEADING_1,
                        spacing: { after: 200 }
                    })
                );
                
                // Créer un tableau si les données sont structurées
                if (jsonData.length > 0) {
                    const maxCols = Math.max(...jsonData.map(row => row.length));
                    
                    if (maxCols > 1 && jsonData.length > 1) {
                        // Créer un tableau
                        const tableRows = jsonData.map(row => 
                            new docx.TableRow({
                                children: Array.from({ length: maxCols }, (_, i) =>
                                    new docx.TableCell({
                                        children: [new docx.Paragraph(String(row[i] || ''))],
                                        margins: { top: 100, bottom: 100, left: 100, right: 100 }
                                    })
                                )
                            })
                        );
                        
                        sections.push(
                            new docx.Table({
                                rows: tableRows,
                                width: { size: 100, type: docx.WidthType.PERCENTAGE }
                            })
                        );
                    } else {
                        // Afficher comme paragraphes
                        jsonData.forEach(row => {
                            if (row.some(cell => cell !== '')) {
                                sections.push(
                                    new docx.Paragraph({
                                        text: row.join(' | '),
                                        spacing: { after: 100 }
                                    })
                                );
                            }
                        });
                    }
                }
                
                // Ajouter un saut de page entre les feuilles (sauf pour la dernière)
                if (sheetIndex < workbook.SheetNames.length - 1) {
                    sections.push(new docx.Paragraph({ pageBreakBefore: true }));
                }
                
                utils.updateProgress(`Traitement feuille ${sheetIndex + 1}/${workbook.SheetNames.length}...`, 50 + (sheetIndex / workbook.SheetNames.length) * 30);
            });
            
            utils.updateProgress('Création du document Word...', 85);
            
            const doc = new docx.Document({
                sections: [{
                    children: sections
                }]
            });
            
            utils.updateProgress('Génération du fichier...', 95);
            
            const blob = await docx.Packer.toBlob(doc);
            
            utils.updateProgress('Téléchargement...', 100);
            
            const originalName = file.name.replace(/\.[^/.]+$/, '');
            utils.downloadFile(blob, `${originalName}_converti.docx`);
            
            utils.hideProgress();
            utils.showStatus(elements.excelStatus, '✅ Excel converti en Word avec succès!', 'success');
            
        } catch (error) {
            utils.handleError(error, elements.excelStatus, 'la conversion Excel vers Word');
        }
    },
    
    // Conversion Word vers PDF (simulation - nécessite une vraie API pour une implémentation complète)
    wordToPdf: async (file) => {
        utils.showProgress('Conversion Word → PDF', 'Analyse du document...', 10);
        
        try {
            // Pour une vraie conversion Word vers PDF, il faudrait utiliser une API externe
            // ou une bibliothèque serveur. Ici, on simule le processus.
            
            utils.updateProgress('Lecture du contenu Word...', 30);
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            utils.updateProgress('Conversion en cours...', 60);
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            utils.updateProgress('Génération du PDF...', 90);
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Pour le moment, on informe l'utilisateur que cette fonctionnalité nécessite un développement supplémentaire
            utils.hideProgress();
            utils.showStatus(elements.wordStatus, '⚠️ Fonction en développement. Utilisez un service en ligne pour cette conversion.', 'error');
            
        } catch (error) {
            utils.handleError(error, elements.wordStatus, 'la conversion Word vers PDF');
        }
    }
};

// Initialisation de l'application
const app = {
    init: () => {
        // Masquer l'écran de chargement après le chargement
        window.addEventListener('load', () => {
            setTimeout(() => {
                elements.loadingScreen.classList.add('hidden');
            }, 1000);
        });
        
        // Gestion du popup de bienvenue
        elements.closePopup?.addEventListener('click', app.closeWelcomePopup);
        elements.startConverting?.addEventListener('click', app.closeWelcomePopup);
        
        // Gestion des thèmes
        elements.themeSelect?.addEventListener('change', app.changeTheme);
        
        // Initialisation des gestionnaires de fichiers
        app.initFileHandlers();
        
        // Initialisation des convertisseurs
        app.initConverters();
        
        // Chargement du thème sauvegardé
        app.loadSavedTheme();
    },
    
    closeWelcomePopup: () => {
        elements.welcomePopup.classList.add('hidden');
    },
    
    changeTheme: (event) => {
        const theme = event.target.value;
        document.body.className = theme;
        localStorage.setItem('convertpro-theme', theme);
    },
    
    loadSavedTheme: () => {
        const savedTheme = localStorage.getItem('convertpro-theme') || 'theme-dark';
        document.body.className = savedTheme;
        if (elements.themeSelect) {
            elements.themeSelect.value = savedTheme;
        }
    },
    
    initFileHandlers: () => {
        // PDF Input
        if (elements.pdfInput) {
            elements.pdfInput.addEventListener('change', () => {
                fileHandlers.handleFileSelect(
                    elements.pdfInput,
                    elements.pdfFileInfo,
                    elements.clearPdf,
                    elements.convertPdf
                );
            });
        }
        
        if (elements.clearPdf) {
            elements.clearPdf.addEventListener('click', () => {
                fileHandlers.clearFile(
                    elements.pdfInput,
                    elements.pdfFileInfo,
                    elements.clearPdf,
                    elements.convertPdf,
                    elements.pdfStatus
                );
            });
        }
        
        // Excel Input
        if (elements.excelInput) {
            elements.excelInput.addEventListener('change', () => {
                fileHandlers.handleFileSelect(
                    elements.excelInput,
                    elements.excelFileInfo,
                    elements.clearExcel,
                    elements.convertExcel
                );
            });
        }
        
        if (elements.clearExcel) {
            elements.clearExcel.addEventListener('click', () => {
                fileHandlers.clearFile(
                    elements.excelInput,
                    elements.excelFileInfo,
                    elements.clearExcel,
                    elements.convertExcel,
                    elements.excelStatus
                );
            });
        }
        
        // Word Input
        if (elements.wordInput) {
            elements.wordInput.addEventListener('change', () => {
                fileHandlers.handleFileSelect(
                    elements.wordInput,
                    elements.wordFileInfo,
                    elements.clearWord,
                    elements.convertWord
                );
            });
        }
        
        if (elements.clearWord) {
            elements.clearWord.addEventListener('click', () => {
                fileHandlers.clearFile(
                    elements.wordInput,
                    elements.wordFileInfo,
                    elements.clearWord,
                    elements.convertWord,
                    elements.wordStatus
                );
            });
        }
    },
    
    initConverters: () => {
        // Conversion PDF vers Excel
        if (elements.convertPdf) {
            elements.convertPdf.addEventListener('click', async () => {
                const file = elements.pdfInput.files[0];
                const validation = utils.validateFile(file, 'pdf');
                
                if (!validation.valid) {
                    utils.showStatus(elements.pdfStatus, validation.error, 'error');
                    return;
                }
                
                elements.convertPdf.classList.add('loading');
                elements.convertPdf.disabled = true;
                
                await converters.pdfToExcel(file);
                
                elements.convertPdf.classList.remove('loading');
                elements.convertPdf.disabled = false;
            });
        }
        
        // Conversion Excel vers Word
        if (elements.convertExcel) {
            elements.convertExcel.addEventListener('click', async () => {
                const file = elements.excelInput.files[0];
                const validation = utils.validateFile(file, 'excel');
                
                if (!validation.valid) {
                    utils.showStatus(elements.excelStatus, validation.error, 'error');
                    return;
                }
                
                elements.convertExcel.classList.add('loading');
                elements.convertExcel.disabled = true;
                
                await converters.excelToWord(file);
                
                elements.convertExcel.classList.remove('loading');
                elements.convertExcel.disabled = false;
            });
        }
        
        // Conversion Word vers PDF
        if (elements.convertWord) {
            elements.convertWord.addEventListener('click', async () => {
                const file = elements.wordInput.files[0];
                const validation = utils.validateFile(file, 'word');
                
                if (!validation.valid) {
                    utils.showStatus(elements.wordStatus, validation.error, 'error');
                    return;
                }
                
                elements.convertWord.classList.add('loading');
                elements.convertWord.disabled = true;
                
                await converters.wordToPdf(file);
                
                elements.convertWord.classList.remove('loading');
                elements.convertWord.disabled = false;
            });
        }
    }
};

// Gestion des erreurs globales
window.addEventListener('error', (event) => {
    console.error('Erreur globale:', event.error);
    
    // Masquer la progression en cas d'erreur
    utils.hideProgress();
    
    // Afficher une notification d'erreur générique
    const notification = document.createElement('div');
    notification.className = 'error-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #d13438;
        color: white;
        padding: 16px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        z-index: 10001;
        max-width: 300px;
        font-size: 14px;
        animation: slideInRight 0.3s ease-out;
    `;
    notification.textContent = 'Une erreur inattendue s\'est produite. Veuillez réessayer.';
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
});

// Gestion du drag & drop
const initDragAndDrop = () => {
    const fileInputs = [elements.pdfInput, elements.excelInput, elements.wordInput];
    
    fileInputs.forEach(input => {
        if (!input) return;
        
        const wrapper = input.closest('.file-input-wrapper');
        const label = wrapper.querySelector('.file-label');
        
        // Prévenir le comportement par défaut
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            label.addEventListener(eventName, preventDefaults, false);
        });
        
        function preventDefaults(e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        // Ajouter les classes visuelles
        ['dragenter', 'dragover'].forEach(eventName => {
            label.addEventListener(eventName, () => {
                label.classList.add('drag-over');
            }, false);
        });
        
        ['dragleave', 'drop'].forEach(eventName => {
            label.addEventListener(eventName, () => {
                label.classList.remove('drag-over');
            }, false);
        });
        
        // Gérer le drop
        label.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                input.files = files;
                input.dispatchEvent(new Event('change'));
            }
        }, false);
    });
};

// Styles pour le drag & drop
const dragDropStyles = `
    .file-label.drag-over {
        border-color: var(--primary-color) !important;
        background: var(--background-tertiary) !important;
        transform: scale(1.02);
    }
    
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;

// Ajouter les styles
const styleSheet = document.createElement('style');
styleSheet.textContent = dragDropStyles;
document.head.appendChild(styleSheet);

// Utilitaires supplémentaires pour l'analyse PDF avancée
const pdfUtils = {
    // Détecter les tableaux dans le PDF
    detectTables: (textItems) => {
        const positions = textItems.map(item => ({
            text: item.str,
            x: Math.round(item.transform[4]),
            y: Math.round(item.transform[5]),
            width: item.width
        }));
        
        // Grouper par lignes (même Y)
        const lines = {};
        positions.forEach(item => {
            const key = item.y;
            if (!lines[key]) lines[key] = [];
            lines[key].push(item);
        });
        
        // Trier chaque ligne par X
        Object.keys(lines).forEach(y => {
            lines[y].sort((a, b) => a.x - b.x);
        });
        
        return lines;
    },
    
    // Détecter les colonnes alignées
    detectColumns: (lines) => {
        const allX = [];
        Object.values(lines).forEach(line => {
            line.forEach(item => {
                if (!allX.includes(item.x)) {
                    allX.push(item.x);
                }
            });
        });
        
        allX.sort((a, b) => a - b);
        
        // Regrouper les X proches (tolérance de 5 pixels)
        const columnX = [];
        let currentGroup = [allX[0]];
        
        for (let i = 1; i < allX.length; i++) {
            if (allX[i] - allX[i-1] <= 5) {
                currentGroup.push(allX[i]);
            } else {
                columnX.push(Math.min(...currentGroup));
                currentGroup = [allX[i]];
            }
        }
        if (currentGroup.length > 0) {
            columnX.push(Math.min(...currentGroup));
        }
        
        return columnX;
    }
};

// Amélioration de la conversion PDF avec détection de structure
const enhancedPdfToExcel = async (file) => {
    utils.showProgress('Conversion PDF → Excel', 'Analyse avancée du PDF...', 10);
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const numPages = pdf.numPages;
        
        const allSheets = [];
        
        for (let pageNum = 1; pageNum <= numPages; pageNum++) {
            utils.updateProgress(`Analyse page ${pageNum}/${numPages}...`, 20 + (pageNum / numPages) * 50);
            
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            
            if (textContent.items.length === 0) continue;
            
            const lines = pdfUtils.detectTables(textContent.items);
            const columnX = pdfUtils.detectColumns(lines);
            
            const pageData = [];
            const sortedY = Object.keys(lines).sort((a, b) => b - a);
            
            sortedY.forEach(y => {
                const line = lines[y];
                const row = new Array(columnX.length).fill('');
                
                line.forEach(item => {
                    // Trouver la colonne la plus proche
                    let closestCol = 0;
                    let minDistance = Math.abs(item.x - columnX[0]);
                    
                    for (let i = 1; i < columnX.length; i++) {
                        const distance = Math.abs(item.x - columnX[i]);
                        if (distance < minDistance) {
                            minDistance = distance;
                            closestCol = i;
                        }
                    }
                    
                    // Ajouter le texte à la cellule (concaténer si nécessaire)
                    if (row[closestCol]) {
                        row[closestCol] += ' ' + item.text;
                    } else {
                        row[closestCol] = item.text;
                    }
                });
                
                // Ne pas ajouter des lignes complètement vides
                if (row.some(cell => cell.trim() !== '')) {
                    pageData.push(row);
                }
            });
            
            if (pageData.length > 0) {
                allSheets.push({
                    name: `Page ${pageNum}`,
                    data: pageData
                });
            }
        }
        
        utils.updateProgress('Création du fichier Excel...', 80);
        
        // Créer le classeur avec plusieurs feuilles si nécessaire
        const workbook = XLSX.utils.book_new();
        
        if (allSheets.length === 1) {
            // Une seule feuille
            const worksheet = XLSX.utils.aoa_to_sheet(allSheets[0].data);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Données PDF');
        } else {
            // Plusieurs feuilles
            allSheets.forEach(sheet => {
                const worksheet = XLSX.utils.aoa_to_sheet(sheet.data);
                XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
            });
        }
        
        // Auto-ajustement des colonnes
        workbook.SheetNames.forEach(sheetName => {
            const worksheet = workbook.Sheets[sheetName];
            const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
            
            const colWidths = [];
            for (let col = range.s.c; col <= range.e.c; col++) {
                let maxWidth = 10;
                for (let row = range.s.r; row <= range.e.r; row++) {
                    const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
                    const cell = worksheet[cellAddress];
                    if (cell && cell.v) {
                        maxWidth = Math.max(maxWidth, String(cell.v).length);
                    }
                }
                colWidths.push({ width: Math.min(maxWidth + 2, 50) });
            }
            worksheet['!cols'] = colWidths;
        });
        
        utils.updateProgress('Finalisation...', 95);
        
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([excelBuffer], { 
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
        });
        
        const originalName = file.name.replace(/\.[^/.]+$/, '');
        utils.downloadFile(blob, `${originalName}_converti.xlsx`);
        
        utils.hideProgress();
        utils.showStatus(elements.pdfStatus, '✅ PDF converti en Excel avec détection de structure!', 'success');
        
    } catch (error) {
        utils.handleError(error, elements.pdfStatus, 'la conversion PDF vers Excel');
    }
};

// Remplacer la fonction de conversion PDF par la version améliorée
converters.pdfToExcel = enhancedPdfToExcel;

// Vérification de la compatibilité du navigateur
const checkBrowserCompatibility = () => {
    const features = {
        'FileReader': typeof FileReader !== 'undefined',
        'Blob': typeof Blob !== 'undefined',
        'URL.createObjectURL': typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function',
        'Promise': typeof Promise !== 'undefined',
        'async/await': (async () => {})().constructor === Promise
    };
    
    const unsupported = Object.entries(features).filter(([name, supported]) => !supported);
    
    if (unsupported.length > 0) {
        const message = `Votre navigateur ne supporte pas certaines fonctionnalités nécessaires: ${unsupported.map(([name]) => name).join(', ')}. Veuillez utiliser un navigateur plus récent.`;
        
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            background: #d13438;
            color: white;
            padding: 16px;
            text-align: center;
            z-index: 10002;
            font-size: 14px;
        `;
        notification.textContent = message;
        document.body.insertBefore(notification, document.body.firstChild);
        
        return false;
    }
    
    return true;
};

// Initialisation avec vérification de compatibilité
document.addEventListener('DOMContentLoaded', () => {
    if (checkBrowserCompatibility()) {
        app.init();
        initDragAndDrop();
        
        // Configuration de PDF.js
        if (typeof pdfjsLib !== 'undefined') {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        
        console.log('🚀 ConvertPro initialisé avec succès!');
    }
});

// Service Worker pour le cache (optionnel)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Enregistrement du service worker désactivé pour éviter les problèmes de cache
        // navigator.serviceWorker.register('/sw.js');
    });
}