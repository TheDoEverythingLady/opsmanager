<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dialysis Centre Compliance Audit Tool</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.23/jspdf-autotable.min.js"></script>
    <style>
        body {
            font-family: 'Inter', sans-serif;
        }
        .section-title {
            cursor: pointer;
        }
        .section-content {
            max-height: 0;
            overflow: hidden;
            transition: max-height 0.5s ease-in-out;
        }
        .section-content.open {
            max-height: 10000px;
        }
        .nav-item {
            display: flex;
            align-items: center;
            padding: 1rem;
            cursor: pointer;
            border-radius: 0.5rem;
            transition: background-color 0.2s ease-in-out;
        }
        .nav-item:hover {
            background-color: rgba(0, 0, 0, 0.2);
        }
        .nav-item.active {
            background-color: #7f1d1d;
            color: white;
            box-shadow: 0 4px 6px -1px rgba(127, 29, 29, 0.5), 0 2px 4px -1px rgba(127, 29, 29, 0.2);
        }
        .custom-radio {
            appearance: none;
            background-color: #f3f4f6;
            border: 1px solid #d1d5db;
            padding: 12px;
            border-radius: 50%;
            display: inline-block;
            position: relative;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
            width: 24px;
            height: 24px;
        }
        .custom-radio:checked {
            background-color: #990000;
            border-color: #700000;
        }
        .custom-radio:checked::after {
            content: '';
            width: 12px;
            height: 12px;
            border-radius: 50%;
            background: white;
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
        }
        .audit-item {
            display: grid;
            grid-template-columns: 1fr auto;
            align-items: center;
            gap: 1rem;
        }
        .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        }
        .modal-content {
            background-color: white;
            padding: 2rem;
            border-radius: 0.5rem;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            max-width: 500px;
            width: 90%;
        }
        
        /* Tailwind Typography for formatted text */
        @tailwind base;
        @tailwind components;
        @tailwind utilities;

        @layer components {
            .prose h3 {
                @apply text-2xl font-bold mt-8 mb-4 text-red-800;
            }
            .prose h4 {
                @apply text-xl font-semibold mt-6 mb-3 text-gray-800;
            }
            .prose ul {
                @apply list-disc list-inside space-y-2;
            }
            .prose ul ul {
                @apply list-circle pl-6;
            }
        }
    </style>
</head>
<body class="bg-gray-100 flex flex-col md:flex-row min-h-screen">
    <script type="module">
        import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, doc, addDoc, setDoc, updateDoc, onSnapshot, collection, query, orderBy, where } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

        // Firebase global variables
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
        const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
        const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

        // Initialize Firebase
        const app = initializeApp(firebaseConfig);
        const db = getFirestore(app);
        const auth = getAuth(app);
        let userId = null;
        
        // Data and UI elements
        const auditForm = document.getElementById('auditForm');
        const totalScoreEl = document.getElementById('totalScore');
        const scoreProgressBar = document.getElementById('scoreProgressBar');
        const categoryScoresEl = document.getElementById('categoryScores');
        const isoSectionContent = document.querySelector('#isoSection .section-content');
        const tasksListEl = document.getElementById('tasksList');
        const reportsListEl = document.getElementById('reportsList');
        const submitAuditBtn = document.getElementById('submitAuditBtn');
        const generateReportBtn = document.getElementById('generateReportBtn');
        const exportExcelBtn = document.getElementById('exportExcelBtn');
        const exportWordBtn = document.getElementById('exportWordBtn');

        // AI Assistant elements
        const chatContainer = document.getElementById('chatContainer');
        const promptInput = document.getElementById('promptInput');
        const sendForm = document.getElementById('sendForm');
        const loadingIndicator = document.getElementById('loadingIndicator');
        let chatHistory = [];
        
        const auditData = {
            'A. Facility & Environment (140 pts)': [
                // Licensing & Certificates (30 pts)
                { q: 'Valid SAHPRA License is displayed.', score: 10 },
                { q: 'Valid Department of Health license is displayed (if applicable).', score: 10 },
                { q: 'Valid Certificate of Occupancy / Fire Department approval is available.', score: 5 },
                { q: 'Valid Plumbing Certificate (CoC) for water installation is available.', score: 5 },
                // General Facility (20 pts)
                { q: 'Entrance is clearly marked, well-lit, and accessible.', score: 4 },
                { q: 'Parking is adequate and safe for patients and staff.', score: 4 },
                { q: 'Emergency floor plan is accurate and visibly displayed in key areas.', score: 4 },
                { q: 'List of emergency contact numbers (Hospital, Fire, Police, Ambulance) is clearly displayed.', score: 4 },
                { q: 'Unit is adequately air-conditioned with service records and temperature logs available.', score: 4 },
                // Clinical & Admin Areas (25 pts)
                { q: 'Unit manager\'s office is organized with secure storage for files.', score: 4 },
                { q: 'Nurses\' station is clean, organized, and allows for clear patient observation.', score: 4 },
                { q: 'Nephrologist consultation room is private, clean, and has an examination bed.', score: 4 },
                { q: 'Patient records are stored securely to ensure confidentiality (locked cabinets/password-protected).', score: 5 },
                { q: 'Archive for old patient records is locked, secure, and protected from environmental damage.', score: 4 },
                { q: 'Separate, clean, and accessible toilets are provided for patients and staff.', score: 4 },
                // Infection Prevention & Control (35 pts)
                { q: 'Hand washbasins are visually clean, with no personal belongings.', score: 3 },
                { q: 'Basins have elbow/sensor-operated taps and are separate from clinical sinks.', score: 3 },
                { q: 'Approved antiseptic hand scrub (e.g., Bioscrub) is available at each basin.', score: 3 },
                { q: 'Disposable paper towels and a nearby hands-free waste bin are available at each basin.', score: 3 },
                { q: 'Infection control policies (including hand hygiene) are available and staff training is documented.', score: 5 },
                { q: 'Bio-hazardous sharps containers are available, not overfilled, and correctly assembled.', score: 5 },
                { q: 'Sluice room is clean, well-ventilated, and has appropriate mop brackets/storage.', score: 5 },
                { q: 'Poisons and disinfectants are clearly marked and stored in a locked, separate area from medications.', score: 5 },
                // Stock & Waste Management (30 pts)
                { q: 'A valid contract with a licensed biological waste removal company is in place.', score: 5 },
                { q: 'DEA certificate for biological waste generation is available.', score: 5 },
                { q: 'Stock room is clean, organized with items on shelves (not on the floor).', score: 4 },
                { q: 'Stock room is air-conditioned with temperature logs maintained.', score: 4 },
                { q: 'Medicine fridge has an external thermometer and daily temperature logs are maintained within range (2-8°C).', score: 4 },
                { q: 'Linen room is clean with linen stored on shelves in a dust-free manner.', score: 4 },
                { q: 'Adequate stock levels of disposables and medications are maintained.', score: 4 },
            ],
            'B. Staffing & Training (30 pts)': [
                { q: 'All nursing staff have a current, valid SANC registration.', score: 6 },
                { q: 'All clinical staff hold a valid Basic Life Support (BLS) certificate.', score: 6 },
                { q: 'Documented evidence of staff training on key policies (Infection Control, Disaster Plan).', score: 6 },
                { q: 'Hepatitis B vaccination records (or immunity status) are documented for all clinical staff.', score: 6 },
                { q: 'A formal EPO (Erythropoietin) administration regime/policy is in place and followed.', score: 6 },
            ],
            'C. RO Water System (50 pts)': [
                { q: 'Daily water quality logbook is maintained for: Total Chlorine (<0.1ppm).', score: 5 },
                { q: 'Daily water quality logbook is maintained for: Hardness.', score: 5 },
                { q: 'Daily water quality logbook is maintained for: Conductivity.', score: 5 },
                { q: 'Daily water quality logbook is maintained for: pH.', score: 5 },
                { q: 'Monthly water sample results for bacteria (e.g., CFU < 100/ml) are available and within limits.', score: 10 },
                { q: 'Monthly water sample results for endotoxin (e.g., LAL < 0.25 EU/ml) are available and within limits.', score: 10 },
                { q: 'RO/Feedwater tank is clean, covered, and compliant with standards.', score: 5 },
                { q: 'A bypass loop is installed in the RO system and staff are trained on its use.', score: 5 },
            ],
            'D. Safety & Emergency (40 pts)': [
                { q: 'A comprehensive disaster plan and evacuation procedure is visible and accessible.', score: 5 },
                { q: 'Firefighting equipment is present, serviced (with dates), and accessible.', score: 5 },
                { q: 'Backup generator is present for critical equipment.', score: 5 },
                { q: 'An uninterrupted power supply (UPS) is present for critical equipment.', score: 5 },
                { q: 'Generator is tested regularly with a service logbook maintained.', score: 10 },
                { q: 'Measures are in place to ensure the physical security of staff and patients.', score: 5 },
                { q: 'A Body Composition Monitor (BCM) scale is available and calibrated.', score: 5 },
            ],
            'E. Isolation Room (10 pts)': [
                { q: 'Room has dedicated air-conditioning with a visible wall thermometer.', score: 2 },
                { q: 'Temperature logs for the isolation room are maintained.', score: 2 },
                { q: 'A terminal cleaning checklist is used and documented after each use.', score: 2 },
                { q: 'A dedicated clinical hand wash basin and correct waste disposal bins are present.', score: 2 },
                { q: 'Dedicated equipment (e.g., stethoscope, BP cuff) is available in the room.', score: 2 },
            ],
            'F. Emergency Trolley (10 pts)': [
                { q: 'Emergency Trolley is sealed/locked.', score: 1 },
                { q: 'Emergency Trolley is located in an easily accessible area.', score: 1 },
                { q: 'A checklist is used for daily checks, with signatures.', score: 3 },
                { q: 'All medications and disposables are within their expiry dates.', score: 3 },
                { q: 'Defibrillator function is checked daily and documented.', score: 2 },
            ],
            'G. Safety Signage (22 pts)': [
                { q: 'General Area: "No Smoking" sign (SANS 1186-1) is visible at all facility entrances.', score: 3 },
                { q: 'General Area: Clear directional signs for Toilets, Reception, and Treatment Areas are present.', score: 2 },
                { q: 'Treatment Area: "Mandatory Hand Washing" sign is placed at all hand wash basins.', score: 3 },
                { q: 'Treatment Area: "Biohazard" symbol (SANS 1186-1) is on doors to sluice room.', score: 1 },
                { q: 'Treatment Area: "Biohazard" symbol (SANS 1186-1) is on doors to dirty utility.', score: 1 },
                { q: 'Treatment Area: "Biohazard" symbol (SANS 1186-1) is on doors to waste holding areas.', score: 1 },
                { q: 'Technical Areas: "Warning: High Voltage" sign is on generator room.', score: 1 },
                { q: 'Technical Areas: "Warning: High Voltage" sign is on main electrical DB.', score: 1 },
                { q: 'Technical Areas: "Warning: Chemical Hazard" signs on chemical storage cupboards/rooms.', score: 2 },
                { q: 'Technical Areas: "Authorized Personnel Only" sign for RO room.', score: 1 },
                { q: 'Technical Areas: "Authorized Personnel Only" sign for stock room.', score: 1 },
                { q: 'Emergency: "Fire Extinguisher" location sign (photoluminescent) is placed above each extinguisher.', score: 2 },
                { q: 'Emergency: "Emergency Exit" signs (photoluminescent) are clearly visible.', score: 1 },
                { q: 'Emergency: The escape route to the emergency exit is free of obstructions.', score: 1 },
                { q: 'Emergency: The emergency exit door is functional (opens outwards) and the route is properly illuminated.', score: 1 },
            ]
        };
        
        const isoGoals = [
            { q: 'A valid service contract is in place for the RO System from an ISO 13485 certified provider.', category: 'RO System' },
            { q: 'RO system maintenance and checks are performed according to a checklist based on ISO 23500.', category: 'RO System' },
            { q: 'The RO System itself has a CE Mark or equivalent international standard certification.', category: 'RO System' },
            { q: 'All critical disposable items (e.g., dialyzers, bloodlines) display a CE mark.', category: 'Facility' },
            { q: 'All hand hygiene disinfectants are CE marked.', category: 'Facility' },
            { q: 'An in-house technician is formally trained and certified for routine water treatment tasks.', category: 'Staffing' },
            { q: 'A formal quality management system (QMS) is in place, approaching ISO 9001 principles.', category: 'Management' },
        ];
        
        // --- Firebase Authentication ---
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                userId = user.uid;
                console.log("User authenticated:", userId);
                document.getElementById('userIdDisplay').textContent = userId;
                document.getElementById('userIdDisplayReports').textContent = userId;
                await setupFirestoreListeners();
            } else {
                console.log("User not authenticated. Signing in anonymously.");
                try {
                    if (initialAuthToken) {
                        await signInWithCustomToken(auth, initialAuthToken);
                    } else {
                        await signInAnonymously(auth);
                    }
                } catch (error) {
                    console.error("Firebase auth error:", error);
                }
            }
        });

        // --- SPA Navigation ---
        document.addEventListener('DOMContentLoaded', () => {
            document.querySelectorAll('nav a').forEach(link => {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    showPage(link.dataset.page);
                    document.querySelectorAll('nav a').forEach(navItem => navItem.classList.remove('active'));
                    link.classList.add('active');
                });
            });
            showPage('auditPage');
            document.querySelector('[data-page="auditPage"]').classList.add('active');
        });

        function showPage(pageId) {
            document.querySelectorAll('main > div').forEach(page => {
                page.style.display = 'none';
            });
            const pageToShow = document.getElementById(pageId);
            if (pageToShow) {
                pageToShow.style.display = 'block';
            }
        }

        // --- Modal Functions ---
        function showModal(message) {
            const modalHtml = `
                <div id="alertModal" class="modal-overlay">
                    <div class="modal-content">
                        <p class="text-gray-800">${message}</p>
                        <div class="flex justify-end mt-4">
                            <button id="closeModalBtn" class="bg-red-800 text-white font-medium py-2 px-4 rounded-lg hover:bg-red-900">Close</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            document.getElementById('closeModalBtn').addEventListener('click', () => {
                document.getElementById('alertModal').remove();
            });
        }
        
        // --- Report Generation and Saving ---
        async function saveReport(reportData) {
            try {
                if (!userId) {
                    showModal("Authentication not complete. Please wait a moment and try again.");
                    return;
                }
                const reportsCollection = collection(db, `artifacts/${appId}/public/data/reports`);
                await addDoc(reportsCollection, reportData);
                showModal("Report saved successfully!");
            } catch (error) {
                console.error("Error saving report to Firestore:", error);
                showModal("Failed to save report. Check console for details.");
            }
        }
        
        generateReportBtn.addEventListener('click', async () => {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            doc.setFontSize(22);
            doc.text("Dialysis Centre Audit Report", 105, 20, null, null, 'center');
            doc.setFontSize(12);
            doc.text(`Date: ${new Date().toLocaleDateString('en-ZA')}`, 105, 30, null, null, 'center');
            
            const finalScore = totalScoreEl.textContent;
            doc.setFontSize(16);
            doc.text(`Final Compliance Score: ${finalScore}`, 14, 45);

            let startY = 55;

            const allAuditItems = {};
            Object.keys(auditData).forEach(category => {
                allAuditItems[category] = auditData[category];
            });

            Object.keys(allAuditItems).forEach(category => {
                const tableData = [];
                allAuditItems[category].forEach((item, index) => {
                    const id = `${category.replace(/[^a-zA-Z0-9]/g, '')}-${index}`;
                    const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                    if (checkedRadio) {
                        const status = checkedRadio.value.toUpperCase();
                        const notes = document.querySelector(`input[name="${id}-notes"]`).value;
                        tableData.push([item.q, status, notes || 'N/A']);
                    }
                });

                if (tableData.length > 0) {
                    doc.autoTable({
                        head: [[category]],
                        body: [],
                        startY: startY,
                        theme: 'plain',
                        headStyles: { fontSize: 14, fontStyle: 'bold', textColor: [0,0,0] }
                    });
                    doc.autoTable({
                        head: [['Audit Point', 'Status', 'Notes']],
                        body: tableData,
                        startY: doc.autoTable.previous.finalY,
                        headStyles: { fillColor: [153, 0, 0] },
                    });
                    startY = doc.autoTable.previous.finalY + 10;
                }
            });

            const isoTableData = [];
            isoGoals.forEach((item, index) => {
                const id = `${item.category.replace(/[^a-zA-Z0-9]/g, '')}-iso-${index}`;
                const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                if (checkedRadio) {
                    const status = checkedRadio.value.toUpperCase();
                    const notes = document.querySelector(`input[name="${id}-notes"]`).value;
                    isoTableData.push([item.q, status, notes || 'N/A']);
                }
            });
            
            if (isoTableData.length > 0) {
                 doc.autoTable({
                    head: [['ISO Compliance Goals']],
                    body: [],
                    startY: startY,
                    theme: 'plain',
                    headStyles: { fontSize: 14, fontStyle: 'bold', textColor: [0,0,0] }
                });
                 doc.autoTable({
                    head: [['Goal', 'Status', 'Notes']],
                    body: isoTableData,
                    startY: doc.autoTable.previous.finalY,
                    headStyles: { fillColor: [153, 0, 0] },
                });
            }
            
            const pdfData = btoa(doc.output());
            const reportData = {
                reportName: `Dialysis_Audit_Report_${new Date().toISOString().split('T')[0]}.pdf`,
                reportType: 'PDF',
                dateCreated: new Date().toISOString(),
                content: pdfData,
                userId: userId,
            };
            await saveReport(reportData);
        });

        exportExcelBtn.addEventListener('click', async () => {
            let csvContent = "Category,Audit Point,Status,Notes\n";

            Object.keys(auditData).forEach(category => {
                auditData[category].forEach((item, index) => {
                    const id = `${category.replace(/[^a-zA-Z0-9]/g, '')}-${index}`;
                    const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                    const status = checkedRadio ? checkedRadio.value.toUpperCase() : 'N/A';
                    const notes = document.querySelector(`input[name="${id}-notes"]`).value || '';
                    const sanitizedNotes = `"${notes.replace(/"/g, '""')}"`;
                    csvContent += `${category.split('(')[0].trim()},"${item.q}",${status},${sanitizedNotes}\n`;
                });
            });

            isoGoals.forEach((item, index) => {
                const id = `${item.category.replace(/[^a-zA-Z0-9]/g, '')}-iso-${index}`;
                const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                const status = checkedRadio ? checkedRadio.value.toUpperCase() : 'N/A';
                const notes = document.querySelector(`input[name="${id}-notes"]`).value || '';
                const sanitizedNotes = `"${notes.replace(/"/g, '""')}"`;
                csvContent += `ISO Compliance - ${item.category},"${item.q}",${status},${sanitizedNotes}\n`;
            });

            const reportData = {
                reportName: `Dialysis_Audit_Report_${new Date().toISOString().split('T')[0]}.csv`,
                reportType: 'CSV',
                dateCreated: new Date().toISOString(),
                content: csvContent,
                userId: userId,
            };
            await saveReport(reportData);
        });

        exportWordBtn.addEventListener('click', async () => {
            let htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Inter', sans-serif; color: #1f2937; }
                        h1, h2, h3 { color: #990000; }
                        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                        th, td { text-align: left; padding: 8px; border: 1px solid #e5e7eb; }
                        th { background-color: #e5e7eb; font-weight: bold; }
                        .score-card { text-align: center; margin-bottom: 20px; }
                    </style>
                </head>
                <body>
                    <h1 style="text-align: center;">Dialysis Centre Audit Report</h1>
                    <p style="text-align: center;">Date: ${new Date().toLocaleDateString('en-ZA')}</p>
                    <div class="score-card">
                        <h2 style="font-size: 24px;">Final Compliance Score</h2>
                        <p style="font-size: 48px; color: #990000; font-weight: bold;">${totalScoreEl.textContent}</p>
                    </div>
            `;
            Object.keys(auditData).forEach(category => {
                htmlContent += `<h3>${category}</h3><table><thead><tr><th>Audit Point</th><th>Status</th><th>Notes</th></tr></thead><tbody>`;
                auditData[category].forEach((item, index) => {
                    const id = `${category.replace(/[^a-zA-Z0-9]/g, '')}-${index}`;
                    const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                    const status = checkedRadio ? checkedRadio.value.toUpperCase() : 'N/A';
                    const notes = document.querySelector(`input[name="${id}-notes"]`).value || 'N/A';
                    htmlContent += `<tr><td>${item.q}</td><td>${status}</td><td>${notes}</td></tr>`;
                });
                htmlContent += `</tbody></table>`;
            });
            htmlContent += `<h3>ISO Compliance Goals</h3><table><thead><tr><th>Goal</th><th>Status</th><th>Notes</th></tr></thead><tbody>`;
            isoGoals.forEach((item, index) => {
                const id = `${item.category.replace(/[^a-zA-Z0-9]/g, '')}-iso-${index}`;
                const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                const status = checkedRadio ? checkedRadio.value.toUpperCase() : 'N/A';
                const notes = document.querySelector(`input[name="${id}-notes"]`).value || 'N/A';
                htmlContent += `<tr><td>${item.q}</td><td>${status}</td><td>${notes}</td></tr>`;
            });
            htmlContent += `</tbody></table></body></html>`;

            const reportData = {
                reportName: `Dialysis_Audit_Report_${new Date().toISOString().split('T')[0]}.doc`,
                reportType: 'DOC',
                dateCreated: new Date().toISOString(),
                content: htmlContent,
                userId: userId,
            };
            await saveReport(reportData);
        });

        // --- Task Generation and Saving ---
        submitAuditBtn.addEventListener('click', async () => {
            try {
                if (!userId) {
                    showModal("Authentication not complete. Please wait a moment and try again.");
                    return;
                }
                const tasksCollection = collection(db, `artifacts/${appId}/public/data/tasks`);
                const nonCompliantItems = [];
                
                Object.keys(auditData).forEach(category => {
                    auditData[category].forEach((item, index) => {
                        const id = `${category.replace(/[^a-zA-Z0-9]/g, '')}-${index}`;
                        const checkedRadio = document.querySelector(`input[name="${id}"]:checked`);
                        if (checkedRadio && checkedRadio.value === 'no') {
                            const notes = document.querySelector(`input[name="${id}-notes"]`).value || '';
                            nonCompliantItems.push({
                                auditPoint: item.q,
                                category: category.split('(')[0].trim(),
                                notes: notes,
                                isCompleted: false,
                                dateCreated: new Date().toISOString(),
                                userId: userId,
                            });
                        }
                    });
                });
                
                if (nonCompliantItems.length > 0) {
                    for (const task of nonCompliantItems) {
                        await addDoc(tasksCollection, task);
                    }
                    showModal(`Audit submitted and ${nonCompliantItems.length} new tasks have been generated for non-compliant items.`);
                    showPage('tasksPage');
                    document.querySelectorAll('nav a').forEach(navItem => navItem.classList.remove('active'));
                    document.querySelector('[data-page="tasksPage"]').classList.add('active');
                } else {
                    showModal("Audit submitted. No new tasks were generated as all items were compliant.");
                }
            } catch (error) {
                console.error("Error generating tasks:", error);
                showModal("Failed to submit audit and generate tasks. Check console for details.");
            }
        });
        
        async function toggleTaskCompletion(taskId, isCompleted) {
            try {
                const taskDocRef = doc(db, `artifacts/${appId}/public/data/tasks`, taskId);
                await updateDoc(taskDocRef, { isCompleted: isCompleted });
            } catch (error) {
                console.error("Error updating task status:", error);
                showModal("Failed to update task status. Check console for details.");
            }
        }

        // --- AI Assistant Functions ---
        async function sendMessage() {
            const prompt = promptInput.value.trim();
            if (!prompt) return;

            // Display user message
            appendMessage('user', prompt);
            promptInput.value = '';
            loadingIndicator.classList.remove('hidden');

            chatHistory.push({ role: 'user', parts: [{ text: prompt }] });

            try {
                const payload = { contents: chatHistory };
                const apiKey = "";
                const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

                let response;
                for (let i = 0; i < 3; i++) { // Exponential backoff with 3 retries
                    try {
                        response = await fetch(apiUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        if (response.ok) break; // Exit loop on success
                    } catch (err) {
                        console.error(`API call failed (retry ${i+1}):`, err);
                    }
                    await new Promise(res => setTimeout(res, Math.pow(2, i) * 1000));
                }

                if (!response || !response.ok) throw new Error('API call failed after multiple retries.');

                const result = await response.json();
                const aiResponse = result?.candidates?.[0]?.content?.parts?.[0]?.text;

                if (aiResponse) {
                    appendMessage('model', aiResponse);
                    chatHistory.push({ role: 'model', parts: [{ text: aiResponse }] });
                } else {
                    appendMessage('model', 'I am sorry, I could not generate a response. Please try again.');
                }
            } catch (error) {
                console.error('Error with AI Assistant:', error);
                appendMessage('model', 'I am sorry, an error occurred. Please try again later.');
            } finally {
                loadingIndicator.classList.add('hidden');
                chatContainer.scrollTop = chatContainer.scrollHeight;
            }
        }

        function appendMessage(role, text) {
            const messageDiv = document.createElement('div');
            const roleClass = role === 'user' ? 'bg-red-800 text-white self-end' : 'bg-gray-200 text-gray-800 self-start';
            messageDiv.className = `p-3 rounded-lg max-w-[80%] my-2 shadow-sm ${roleClass}`;
            messageDiv.textContent = text;
            chatContainer.appendChild(messageDiv);
        }

        sendForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendMessage();
        });

        // --- Firestore Data Listeners ---
        async function setupFirestoreListeners() {
            if (!userId) return;

            // Listener for Tasks
            const tasksQuery = query(collection(db, `artifacts/${appId}/public/data/tasks`));
            onSnapshot(tasksQuery, (querySnapshot) => {
                tasksListEl.innerHTML = '';
                querySnapshot.forEach((doc) => {
                    const task = doc.data();
                    const taskId = doc.id;
                    const li = document.createElement('li');
                    li.className = `flex items-center justify-between p-4 bg-gray-50 rounded-lg shadow-sm border-l-4 ${task.isCompleted ? 'border-green-600' : 'border-red-600'}`;
                    li.innerHTML = `
                        <div class="flex items-center flex-1">
                            <input type="checkbox" data-id="${taskId}" class="form-checkbox h-5 w-5 text-green-600 rounded" ${task.isCompleted ? 'checked' : ''}>
                            <div class="ml-4">
                                <p class="text-gray-800 font-medium ${task.isCompleted ? 'line-through text-gray-500' : ''}">${task.auditPoint}</p>
                                <p class="text-sm text-gray-500 mt-1">Category: ${task.category} | Notes: ${task.notes || 'N/A'}</p>
                            </div>
                        </div>
                    `;
                    tasksListEl.appendChild(li);

                    li.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
                        toggleTaskCompletion(e.target.dataset.id, e.target.checked);
                    });
                });
            });

            // Listener for Reports
            const reportsQuery = query(collection(db, `artifacts/${appId}/public/data/reports`));
            onSnapshot(reportsQuery, (querySnapshot) => {
                reportsListEl.innerHTML = '';
                querySnapshot.forEach((doc) => {
                    const report = doc.data();
                    const reportId = doc.id;
                    const li = document.createElement('li');
                    li.className = 'flex items-center justify-between p-4 bg-gray-50 rounded-lg shadow-sm border-l-4 border-red-600';
                    li.innerHTML = `
                        <div class="flex-1">
                            <p class="text-gray-800 font-medium">${report.reportName}</p>
                            <p class="text-sm text-gray-500 mt-1">Type: ${report.reportType} | Date: ${new Date(report.dateCreated).toLocaleDateString()}</p>
                        </div>
                        <button data-id="${reportId}" data-type="${report.reportType}" data-content='${report.content}' data-filename="${report.reportName}" class="download-btn bg-red-800 text-white font-medium py-1 px-3 rounded-lg hover:bg-red-900">
                            Download
                        </button>
                    `;
                    reportsListEl.appendChild(li);
                });
                
                document.querySelectorAll('.download-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const content = e.target.dataset.content;
                        const type = e.target.dataset.type;
                        const filename = e.target.dataset.filename;
                        let blob;
                        
                        if (type === 'PDF') {
                            const binaryString = atob(content);
                            const len = binaryString.length;
                            const bytes = new Uint8Array(len);
                            for (let i = 0; i < len; i++) {
                                bytes[i] = binaryString.charCodeAt(i);
                            }
                            blob = new Blob([bytes], { type: 'application/pdf' });
                        } else if (type === 'CSV') {
                            blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
                        } else if (type === 'DOC') {
                            blob = new Blob([content], { type: 'application/msword;charset=utf-8;' });
                        }
                        
                        const link = document.createElement("a");
                        const url = URL.createObjectURL(blob);
                        link.setAttribute("href", url);
                        link.setAttribute("download", filename);
                        link.style.visibility = 'hidden';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    });
                });
            });
        }
        
        // --- Remaining client-side logic ---
        function createQuestionHTML(item, category, index, isIso = false) {
            const id = `${category.replace(/[^a-zA-Z0-9]/g, '')}-${index}`;
            const name = id;
            return `
                <div class="py-4 border-b last:border-b-0">
                    <div class="audit-item">
                        <label for="${id}-yes" class="block text-md font-medium text-gray-700">${item.q}</label>
                        <div class="flex items-center space-x-4">
                            <div class="flex items-center">
                                <input type="radio" id="${id}-yes" name="${name}" value="yes" class="custom-radio" data-score="${item.score || 0}" data-category="${category}" ${isIso ? 'data-iso="true"' : ''}>
                                <label for="${id}-yes" class="ml-2 text-sm text-gray-600">Yes</label>
                            </div>
                            <div class="flex items-center">
                                <input type="radio" id="${id}-no" name="${name}" value="no" class="custom-radio" data-score="0" data-category="${category}" ${isIso ? 'data-iso="true"' : ''}>
                                <label for="${id}-no" class="ml-2 text-sm text-gray-600">No</label>
                            </div>
                            <div class="flex items-center">
                                <input type="radio" id="${id}-na" name="${name}" value="na" class="custom-radio" data-score="0" data-category="${category}" ${isIso ? 'data-iso="true"' : ''} data-na="true">
                                <label for="${id}-na" class="ml-2 text-sm text-gray-600">N/A</label>
                            </div>
                        </div>
                    </div>
                    <input type="text" placeholder="Comments..." name="${id}-notes" class="mt-2 w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-red-800 focus:border-red-800">
                </div>
            `;
        }
        
        // Populate Audit Form
        Object.keys(auditData).forEach(category => {
            const section = document.createElement('div');
            section.className = 'mb-6 bg-gray-50 p-4 rounded-lg';
            const title = document.createElement('h3');
            title.className = 'text-xl font-semibold mb-2 section-title flex justify-between items-center text-red-800';
            title.innerHTML = `<span>${category}</span><svg class="w-6 h-6 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>`;
            const content = document.createElement('div');
            content.className = 'section-content';
            
            auditData[category].forEach((item, index) => {
                content.innerHTML += createQuestionHTML(item, category, index);
            });

            section.appendChild(title);
            section.appendChild(content);
            auditForm.appendChild(section);
        });
        
        // Populate ISO Goals
        isoGoals.forEach((item, index) => {
            isoSectionContent.innerHTML += createQuestionHTML(item, item.category, `iso-${index}`, true);
        });

        function calculateScores() {
            let totalPossibleScore = 0;
            let currentScore = 0;
            const categoryTotals = {};

            Object.keys(auditData).forEach(cat => {
                categoryTotals[cat] = { current: 0, possible: 0 };
            });

            const inputs = document.querySelectorAll('input[type="radio"]:checked');

            inputs.forEach(input => {
                if (input.dataset.iso === 'true') return;

                const category = input.dataset.category;
                const score = parseInt(input.dataset.score);
                const isNA = input.dataset.na === 'true';

                const questionLabel = input.closest('.py-4').querySelector('label').textContent;
                const questionData = auditData[category]?.find(item => item.q === questionLabel);
                const maxScoreForQuestion = questionData ? questionData.score : 0;
                
                if (!isNA) {
                    categoryTotals[category].possible += maxScoreForQuestion;
                    if (input.value === 'yes') {
                        categoryTotals[category].current += score;
                    }
                }
            });
            
            Object.values(categoryTotals).forEach(catData => {
                totalPossibleScore += catData.possible;
                currentScore += catData.current;
            });

            const overallPercentage = totalPossibleScore > 0 ? Math.round((currentScore / totalPossibleScore) * 100) : 0;
            totalScoreEl.textContent = `${overallPercentage}%`;
            scoreProgressBar.style.width = `${overallPercentage}%`;

            categoryScoresEl.innerHTML = '';
            Object.keys(categoryTotals).forEach(cat => {
                const catData = categoryTotals[cat];
                const catPercentage = catData.possible > 0 ? Math.round((catData.current / catData.possible) * 100) : 100;
                categoryScoresEl.innerHTML += `
                    <div class="flex justify-between items-center text-sm">
                        <span class="font-medium">${cat.split('(')[0].trim()}</span>
                        <span class="font-bold ${catPercentage >= 95 ? 'text-green-600' : 'text-yellow-600'}">${catPercentage}%</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                        <div class="bg-${catPercentage >= 95 ? 'green' : 'yellow'}-500 h-2 rounded-full" style="width: ${catPercentage}%"></div>
                    </div>
                `;
            });
            
            updateChart(categoryTotals);
        }

        auditForm.addEventListener('change', calculateScores);
        isoSectionContent.addEventListener('change', calculateScores);

        document.querySelectorAll('.section-title').forEach(title => {
            title.addEventListener('click', () => {
                const content = title.nextElementSibling;
                const icon = title.querySelector('svg');
                content.classList.toggle('open');
                icon.classList.toggle('rotate-180');
            });
        });
        
        const firstSection = document.querySelector('.section-title');
        if (firstSection) {
            firstSection.click();
        }

        const ctx = document.getElementById('complianceChart').getContext('2d');
        let complianceChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Compliance %',
                    data: [],
                    backgroundColor: 'rgba(153, 0, 0, 0.5)',
                    borderColor: 'rgba(153, 0, 0, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
                plugins: { legend: { display: false }, title: { display: true, text: 'Compliance by Category' } }
            }
        });

        function updateChart(categoryTotals) {
            const labels = Object.keys(categoryTotals).map(cat => cat.split('(')[0].trim());
            const data = Object.values(categoryTotals).map(catData => {
                return catData.possible > 0 ? Math.round((catData.current / catData.possible) * 100) : 100;
            });
            complianceChart.data.labels = labels;
            complianceChart.data.datasets[0].data = data;
            complianceChart.update();
        }

        calculateScores();
    </script>
    <!-- Left Sidebar -->
    <aside class="w-full md:w-64 bg-red-900 text-white p-4 flex flex-col items-center md:h-screen">
        <div class="text-center py-4 border-b border-red-800 w-full mb-6">
            <h2 class="text-xl font-bold">Team Dashboard</h2>
        </div>

        <!-- Navigation -->
        <nav class="w-full space-y-2">
            <a href="#" class="nav-item" data-page="auditPage">
                <span class="mr-3">📋</span> Audit Tool
            </a>
            <a href="#" class="nav-item" data-page="tasksPage">
                <span class="mr-3">✅</span> Tasks
            </a>
            <a href="#" class="nav-item" data-page="reportsPage">
                <span class="mr-3">📈</span> Reports
            </a>
            <a href="#" class="nav-item" data-page="aiAssistantPage">
                <span class="mr-3">🤖</span> AI Assistant
            </a>
            <a href="#" class="nav-item" data-page="auditGuidePage">
                <span class="mr-3">📄</span> Audit Guide
            </a>
        </nav>
    </aside>

    <!-- Main Content Area -->
    <main class="flex-1 p-4 md:p-8 overflow-y-auto">
        <!-- Audit Tool Page -->
        <div id="auditPage" class="page">
            <header class="flex flex-col md:flex-row justify-between items-center mb-8">
                <div class="mb-4 md:mb-0">
                    <h1 class="text-3xl font-bold text-gray-900">Dialysis Centre Audit</h1>
                    <p class="text-gray-600 mt-1">Ensuring Excellence in Patient Care and Regulatory Adherence</p>
                </div>
                <div class="flex space-x-2">
                    <button class="bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded-lg flex items-center transition-colors hover:bg-gray-300">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 2a1 1 0 011 1v6h6a1 1 0 110 2h-6v6a1 1 0 11-2 0v-6H3a1 1 0 110-2h6V3a1 1 0 011-1z" clip-rule="evenodd" /></svg>
                        AI Task Creation
                    </button>
                    <button class="bg-red-800 text-white font-medium py-2 px-4 rounded-lg flex items-center transition-colors hover:bg-red-900">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 2a1 1 0 011 1v6h6a1 1 0 110 2h-6v6a1 1 0 11-2 0v-6H3a1 1 0 110-2h6V3a1 1 0 011-1z" clip-rule="evenodd" /></svg>
                        Add Activity
                    </button>
                </div>
            </header>
            
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <!-- Audit Form and Export Buttons -->
                <div class="lg:col-span-2 bg-white p-6 rounded-lg shadow-md">
                    <h2 class="text-2xl font-semibold mb-6 border-b pb-4 text-red-800">Audit Checklist</h2>
                    <form id="auditForm">
                        <!-- Categories will be injected here by JavaScript -->
                    </form>
                    <div class="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4 mt-8">
                        <button id="submitAuditBtn" class="w-full sm:w-1/3 bg-red-800 text-white font-bold py-3 px-6 rounded-lg hover:bg-red-900 transition duration-300 ease-in-out transform hover:scale-105">
                            Submit Audit
                        </button>
                        <button id="generateReportBtn" class="w-full sm:w-1/3 bg-gray-700 text-white font-bold py-3 px-6 rounded-lg hover:bg-gray-800 transition duration-300 ease-in-out transform hover:scale-105">
                            Save Report (PDF)
                        </button>
                        <button id="exportExcelBtn" class="w-full sm:w-1/3 bg-gray-500 text-white font-bold py-3 px-6 rounded-lg hover:bg-gray-600 transition duration-300 ease-in-out transform hover:scale-105">
                            Save to Excel (CSV)
                        </button>
                        <button id="exportWordBtn" class="w-full sm:w-1/3 bg-gray-500 text-white font-bold py-3 px-6 rounded-lg hover:bg-gray-600 transition duration-300 ease-in-out transform hover:scale-105">
                            Save to Word (.doc)
                        </button>
                    </div>
                </div>

                <!-- Sidebar with Scores and Features -->
                <div class="space-y-8">
                    <!-- Real-time Score -->
                    <div class="bg-white p-6 rounded-lg shadow-md">
                        <h2 class="text-2xl font-semibold mb-4 text-center">Compliance Score</h2>
                        <div class="text-6xl font-bold text-center text-red-800 mb-4" id="totalScore">0%</div>
                        <div class="w-full bg-gray-200 rounded-full h-4">
                            <div id="scoreProgressBar" class="bg-red-800 h-4 rounded-full transition-all duration-500" style="width: 0%"></div>
                        </div>
                        <div id="categoryScores" class="mt-6 space-y-2">
                            <!-- Category scores will be displayed here -->
                        </div>
                    </div>

                    <!-- ISO Compliance Goals -->
                    <div id="isoSection" class="bg-white p-6 rounded-lg shadow-md">
                        <h3 class="text-xl font-semibold mb-4 section-title flex justify-between items-center text-red-800">
                            <span>ISO Compliance Goals</span>
                            <svg class="w-6 h-6 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                        </h3>
                        <div class="section-content space-y-4">
                            <!-- ISO items will be injected here -->
                        </div>
                    </div>

                    <!-- Analytics & Trends -->
                    <div class="bg-white p-6 rounded-lg shadow-md">
                        <h3 class="text-xl font-semibold mb-4 text-red-800">Analytics & Trends</h3>
                        <div class="h-64">
                            <canvas id="complianceChart"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Tasks Page -->
        <div id="tasksPage" class="page" style="display: none;">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-gray-900">Non-Compliance Tasks</h1>
                <p class="text-gray-600 mt-1">Manage and resolve tasks generated from audit non-compliances.</p>
                <div class="mt-2 text-sm font-medium text-gray-700">
                    Your User ID: <span class="font-mono text-red-800" id="userIdDisplay">Loading...</span>
                </div>
            </header>
            <div class="bg-white p-6 rounded-lg shadow-md">
                <h2 class="text-2xl font-semibold mb-6 border-b pb-4 text-red-800">Outstanding Tasks</h2>
                <ul id="tasksList" class="space-y-4">
                    <!-- Tasks will be populated here by Firestore listener -->
                </ul>
            </div>
        </div>

        <!-- Reports Page -->
        <div id="reportsPage" class="page" style="display: none;">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-gray-900">Saved Reports</h1>
                <p class="text-gray-600 mt-1">Access and download your historical audit reports.</p>
                <div class="mt-2 text-sm font-medium text-gray-700">
                    Your User ID: <span class="font-mono text-red-800" id="userIdDisplayReports">Loading...</span>
                </div>
            </header>
            <div class="bg-white p-6 rounded-lg shadow-md">
                <h2 class="text-2xl font-semibold mb-6 border-b pb-4 text-red-800">Report Archive</h2>
                <ul id="reportsList" class="space-y-4">
                    <!-- Reports will be populated here by Firestore listener -->
                </ul>
            </div>
        </div>

        <!-- AI Assistant Page -->
        <div id="aiAssistantPage" class="page" style="display: none;">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-gray-900">AI Assistant</h1>
                <p class="text-gray-600 mt-1">Get AI-powered insights and assistance with your compliance audits.</p>
            </header>
            <div class="bg-white p-6 rounded-lg shadow-md flex flex-col h-[70vh]">
                <div id="chatContainer" class="flex-1 overflow-y-auto p-4 mb-4 border border-gray-300 rounded-lg flex flex-col space-y-4">
                    <!-- Initial welcome message from AI -->
                    <div class="p-3 rounded-lg max-w-[80%] my-2 shadow-sm bg-gray-200 text-gray-800 self-start">
                        Hello! I am your compliance audit assistant. How can I help you today?
                    </div>
                    <!-- Chat messages will be appended here -->
                </div>
                <div id="loadingIndicator" class="hidden flex items-center justify-center p-2 mb-4 text-gray-500">
                    <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-red-800" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Thinking...</span>
                </div>
                <form id="sendForm" class="flex">
                    <input id="promptInput" type="text" placeholder="Ask a question about compliance or audits..." class="flex-1 p-3 border border-gray-300 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-red-800" autocomplete="off">
                    <button type="submit" class="bg-red-800 text-white px-6 rounded-r-lg font-medium hover:bg-red-900 transition-colors duration-200">
                        Send
                    </button>
                </form>
            </div>
        </div>

        <!-- Audit Guide Page -->
        <div id="auditGuidePage" class="page" style="display: none;">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-gray-900">Guide to a Successful Audit</h1>
                <p class="text-gray-600 mt-1">A step-by-step guide for effective audit execution and documentation.</p>
            </header>
            <div class="bg-white p-6 rounded-lg shadow-md prose max-w-none">
                <h3 class="text-2xl font-bold mt-8 mb-4 text-red-800">Guide to a Successful Audit</h3>
                <p>Executing an audit effectively involves a structured approach, focusing on preparation, execution, and documentation. Here's a step-by-step guide to help you.</p>

                <h4 class="text-xl font-semibold mt-6 mb-3 text-gray-800">I. Before You Begin (Tonight / Early Morning)</h4>
                <ol class="list-decimal list-inside space-y-4 pl-4">
                    <li>
                        <strong>Review the Audit Plan & Scope:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Understand your specific objectives for tomorrow:</strong> What areas are you assigned? What specific controls or processes are you testing?</li>
                            <li><strong>Review the scope and methodology:</strong> What are the boundaries? What techniques (interviews, document review, data analysis, walkthroughs, testing) will you use?</li>
                            <li><strong>Identify key risks and areas of focus:</strong> Are there any known high-risk areas from previous audits or planning documents?</li>
                        </ul>
                    </li>
                    <li>
                        <strong>Gather Necessary Documents & Tools:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Audit Workpapers/Templates:</strong> Ensure you have the right templates for documenting findings, testing results, interview notes, etc.</li>
                            <li><strong>Prior Audit Reports/Findings:</strong> Review relevant previous audit findings or recommendations, especially if they relate to your scope.</li>
                            <li><strong>Relevant Policies/Procedures:</strong> If you're testing compliance, have the current versions of the policies/procedures at hand (or know where to access them quickly).</li>
                            <li><strong>Request List/Information Needs:</strong> Double-check what information or documents you requested.</li>
                        </ul>
                    </li>
                    <li>
                        <strong>Prepare for Interviews:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Identify your interviewees:</strong> Know their roles and responsibilities.</li>
                            <li><strong>Draft your questions:</strong> Prepare a set of open-ended questions to guide the conversation.</li>
                            <li><strong>Schedule and confirm:</strong> Make sure the meetings are confirmed and the interviewees are aware of the purpose.</li>
                        </ul>
                    </li>
                </ol>

                <h4 class="text-xl font-semibold mt-6 mb-3 text-gray-800">II. During the Audit (Tomorrow)</h4>
                <ol class="list-decimal list-inside space-y-4 pl-4">
                    <li>
                        <strong>Start with an Opening Meeting:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Greet stakeholders:</strong> Briefly re-introduce yourself and the purpose of the audit.</li>
                            <li><strong>Set expectations:</strong> Confirm the scope, timeline, and what will be needed from the team.</li>
                        </ul>
                    </li>
                    <li>
                        <strong>Conduct Walkthroughs and Testing:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Follow the process:</strong> Observe the process being performed.</li>
                            <li><strong>Perform tests:</strong> Execute the planned tests to verify controls.</li>
                            <li><strong>Document thoroughly:</strong> Record your observations, the evidence you reviewed, and the results of your tests in your workpapers.</li>
                        </ul>
                    </li>
                    <li>
                        <strong>Interview Stakeholders:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Listen actively:</strong> Pay close attention to what is said and not said.</li>
                            <li><strong>Take detailed notes:</strong> Record key points, follow-up actions, and any potential issues.</li>
                        </ul>
                    </li>
                </ol>

                <h4 class="text-xl font-semibold mt-6 mb-3 text-gray-800">III. After the Audit (Documentation & Follow-up)</h4>
                <ol class="list-decimal list-inside space-y-4 pl-4">
                    <li>
                        <strong>Summarize Your Findings:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Draft preliminary findings:</strong> Create a summary of any issues or observations.</li>
                            <li><strong>Hold a closing meeting:</strong> Discuss your preliminary findings with the audited team to ensure factual accuracy and get their feedback.</li>
                        </ul>
                    </li>
                    <li>
                        <strong>Finalize Documentation:</strong>
                        <ul class="list-disc list-inside space-y-2 mt-2 pl-6">
                            <li><strong>Complete your workpapers:</strong> Fill in all remaining sections and ensure all findings are supported by sufficient evidence.</li>
                            <li><strong>Draft the report:</strong> Use your workpapers to write the final audit report.</li>
                        </ul>
                    </li>
                </ol>
                <p class="mt-8">By following these steps, you can ensure your audit is conducted with professionalism and rigor, leading to clear, actionable insights.</p>
            </div>
        </div>
    </main>
</body>
</html>
