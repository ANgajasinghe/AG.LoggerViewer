/* Logger Viewer — dashboard interactions */
(function () {
    'use strict';

    /* ---- Theme toggle ---- */
    function initTheme() {
        var html        = document.documentElement;
        var toggleBtn   = document.getElementById('agThemeToggle');
        var iconEl      = toggleBtn ? toggleBtn.querySelector('i') : null;
        var labelEl     = toggleBtn ? toggleBtn.querySelector('span') : null;

        var saved = localStorage.getItem('lv-theme') || 'dark';
        applyTheme(saved);

        if (toggleBtn) {
            toggleBtn.addEventListener('click', function () {
                var next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
                applyTheme(next);
                localStorage.setItem('lv-theme', next);
            });
        }

        function applyTheme(theme) {
            html.setAttribute('data-theme', theme);
            if (iconEl)  iconEl.className  = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
            if (labelEl) labelEl.textContent = theme === 'light' ? 'Dark' : 'Light';
        }
    }

    /* ---- Sidebar toggle (mobile) ---- */
    function initSidebar() {
        var sidebar  = document.getElementById('agSidebar');
        var openBtn  = document.getElementById('agSidebarOpen');
        var closeBtn = document.getElementById('agSidebarClose');
        var overlay  = document.getElementById('agOverlay');

        if (!sidebar) return;

        function openSidebar()  { sidebar.classList.add('open');    if (overlay) overlay.classList.add('visible'); }
        function closeSidebar() { sidebar.classList.remove('open'); if (overlay) overlay.classList.remove('visible'); }

        if (openBtn)  openBtn.addEventListener('click',  openSidebar);
        if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
        if (overlay)  overlay.addEventListener('click',  function (e) {
            if (!e.target.closest('#agDetailPanel')) closeSidebar();
        });
    }

    /* ---- Date filter ---- */
    function initDateFilter() {
        var fromInput = document.getElementById('agFromDate');
        var toInput   = document.getElementById('agToDate');
        var btn       = document.getElementById('agApplyFilter');
        if (!fromInput || !toInput) return;

        var params = new URLSearchParams(window.location.search);
        var sd = params.get('startDate'); var ed = params.get('endDate');
        if (sd) fromInput.value = sd;
        if (ed) toInput.value   = ed;

        if (btn) {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                var qs = new URLSearchParams();
                if (fromInput.value) qs.set('startDate', fromInput.value);
                if (toInput.value)   qs.set('endDate',   toInput.value);
                window.location.href = window.location.pathname + '?' + qs.toString();
            });
        }
    }

    /* ---- Detail slide-in panel ---- */
    function initDetailPanel() {
        var panel     = document.getElementById('agDetailPanel');
        var overlay   = document.getElementById('agPanelOverlay');
        var closeBtn  = document.getElementById('agPanelClose');
        var expandBtn = document.getElementById('agPanelExpand');
        if (!panel) return;

        var expanded = false;

        function openPanel(idx) {
            var tpl  = document.getElementById('ag-entry-' + idx);
            var body = document.getElementById('agPanelBody');
            if (tpl && body) body.innerHTML = tpl.innerHTML;
            panel.classList.add('open');
            if (overlay) overlay.classList.add('visible');
        }

        function closePanel() {
            panel.classList.remove('open');
            if (overlay) overlay.classList.remove('visible');
        }

        function toggleExpand() {
            expanded = !expanded;
            panel.classList.toggle('expanded', expanded);
            if (expandBtn) {
                var icon = expandBtn.querySelector('i');
                if (icon) icon.className = expanded ? 'fas fa-compress-alt' : 'fas fa-expand-alt';
                expandBtn.title = expanded ? 'Collapse panel' : 'Expand panel';
            }
        }

        document.querySelectorAll('[data-entry-index]').forEach(function (row) {
            row.addEventListener('click', function () { openPanel(this.dataset.entryIndex); });
        });

        if (closeBtn)  closeBtn.addEventListener('click',  closePanel);
        if (expandBtn) expandBtn.addEventListener('click', toggleExpand);
        if (overlay)   overlay.addEventListener('click',   function (e) { if (e.target === overlay) closePanel(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    }

    /* ---- Timeline bar chart ---- */
    function initTimelineChart() {
        var canvas = document.getElementById('agTimelineChart');
        if (!canvas || typeof Chart === 'undefined') return;

        var raw = canvas.dataset.chartData;
        if (!raw) return;

        var data;
        try { data = JSON.parse(raw); } catch (e) { return; }

        new Chart(canvas, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [
                    { label: 'Fatal',   data: data.fatals,   backgroundColor: 'rgba(154,46,89,0.75)',   borderColor: '#9a2e59', borderWidth: 0, borderRadius: 2, borderSkipped: false },
                    { label: 'Error',   data: data.errors,   backgroundColor: 'rgba(242,73,92,0.75)',   borderColor: '#f2495c', borderWidth: 0, borderRadius: 2, borderSkipped: false },
                    { label: 'Warning', data: data.warnings, backgroundColor: 'rgba(255,152,48,0.75)',  borderColor: '#ff9830', borderWidth: 0, borderRadius: 2, borderSkipped: false },
                    { label: 'Info',    data: data.infos,    backgroundColor: 'rgba(87,148,242,0.75)',  borderColor: '#5794f2', borderWidth: 0, borderRadius: 2, borderSkipped: false },
                    { label: 'Debug',   data: data.debugs,   backgroundColor: 'rgba(133,199,99,0.75)',  borderColor: '#85c763', borderWidth: 0, borderRadius: 2, borderSkipped: false },
                    { label: 'Verbose', data: data.verboses, backgroundColor: 'rgba(141,147,161,0.75)', borderColor: '#8d93a1', borderWidth: 0, borderRadius: 2, borderSkipped: false }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false, animation: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: '#8d93a1', font: { size: 10 }, boxWidth: 10, padding: 10 }
                    },
                    tooltip: {
                        backgroundColor: '#1f2227', borderColor: '#2c2f35', borderWidth: 1,
                        titleColor: '#d0d5dd', bodyColor: '#8d93a1', padding: 8
                    }
                },
                scales: {
                    x: { stacked: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8d93a1', font: { size: 9 }, maxRotation: 0, maxTicksLimit: 12 } },
                    y: { stacked: true, beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8d93a1', font: { size: 9 }, precision: 0 } }
                }
            }
        });
    }

    /* ---- Level distribution donut chart ---- */
    function initDonutChart() {
        var canvas = document.getElementById('agDonutChart');
        if (!canvas || typeof Chart === 'undefined') return;

        var levels = [
            { label: 'Fatal',   count: parseInt(canvas.dataset.fatals   || '0', 10), bg: 'rgba(154,46,89,0.85)',  border: '#9a2e59' },
            { label: 'Error',   count: parseInt(canvas.dataset.errors   || '0', 10), bg: 'rgba(242,73,92,0.85)',  border: '#f2495c' },
            { label: 'Warning', count: parseInt(canvas.dataset.warnings || '0', 10), bg: 'rgba(255,152,48,0.85)', border: '#ff9830' },
            { label: 'Info',    count: parseInt(canvas.dataset.infos    || '0', 10), bg: 'rgba(87,148,242,0.85)', border: '#5794f2' },
            { label: 'Debug',   count: parseInt(canvas.dataset.debugs   || '0', 10), bg: 'rgba(133,199,99,0.85)', border: '#85c763' },
            { label: 'Verbose', count: parseInt(canvas.dataset.verboses || '0', 10), bg: 'rgba(141,147,161,0.85)', border: '#8d93a1' }
        ].filter(function (l) { return l.count > 0; });

        if (levels.length === 0) return;

        new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels: levels.map(function (l) { return l.label; }),
                datasets: [{
                    data: levels.map(function (l) { return l.count; }),
                    backgroundColor: levels.map(function (l) { return l.bg; }),
                    borderColor:     levels.map(function (l) { return l.border; }),
                    borderWidth: 1.5,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: false, animation: { duration: 600 },
                cutout: '68%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#8d93a1', font: { size: 10 }, boxWidth: 10, padding: 10 }
                    },
                    tooltip: {
                        backgroundColor: '#1f2227', borderColor: '#2c2f35', borderWidth: 1,
                        titleColor: '#d0d5dd', bodyColor: '#8d93a1', padding: 8,
                        callbacks: {
                            label: function (ctx) {
                                var total = ctx.dataset.data.reduce(function (a, b) { return a + b; }, 0);
                                var pct = total > 0 ? Math.round(ctx.parsed / total * 100) : 0;
                                return ' ' + ctx.label + ': ' + ctx.parsed + ' (' + pct + '%)';
                            }
                        }
                    }
                }
            }
        });
    }

    /* ---- Log table search ---- */
    function initSearch() {
        var input   = document.getElementById('agSearch');
        var counter = document.getElementById('agSearchCount');
        if (!input) return;

        var rows = Array.prototype.slice.call(document.querySelectorAll('tbody tr[data-search]'));

        input.addEventListener('input', function () {
            var term = this.value.trim().toLowerCase();
            var visible = 0;
            rows.forEach(function (row) {
                var match = !term || (row.dataset.search || '').toLowerCase().indexOf(term) !== -1;
                row.classList.toggle('ag-row-hidden', !match);
                if (match) visible++;
            });
            if (counter) {
                counter.textContent = term
                    ? visible + ' match' + (visible !== 1 ? 'es' : '')
                    : rows.length + ' records';
            }
        });
    }

    /* ---- Init all ---- */
    document.addEventListener('DOMContentLoaded', function () {
        initTheme();
        initSidebar();
        initDateFilter();
        initDetailPanel();
        initTimelineChart();
        initDonutChart();
        initSearch();
    });
}());
