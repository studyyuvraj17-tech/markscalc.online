        // DOM References
        const elInputTotal = document.getElementById('input-total');
        const elInputDeleted = document.getElementById('input-deleted');
        const elInputCorrect = document.getElementById('input-correct');
        const elInputIncorrect = document.getElementById('input-incorrect');
        const elInputBlank = document.getElementById('input-blank');
        const elWarning = document.getElementById('validation-warning');
        const elWarningText = document.getElementById('validation-text');

        /**
         * Select an exam preset and update UI & calculations
         */
        function selectPreset(key) {
            const preset = EXAM_PRESETS[key] || EXAM_PRESETS[pageConfig.fallback];
            state.presetKey = preset.id;
            state.baseQuestions = preset.totalQuestions;
            state.deletedQuestions = 0;
            state.validQuestions = preset.totalQuestions;
            state.maxMarks = preset.maxMarks;
            state.posMark = preset.posMark;
            state.negRatio = preset.negRatio;
            state.negMark = preset.posMark * preset.negRatio;
            state.proportionalMaxMarks = preset.proportionalMaxMarks;

            // A new exam starts with a clean answer sheet. Do not carry attempts or
            // an enabled OMR blank-question check from the previous preset.
            state.correct = 0;
            state.incorrect = 0;
            state.blankQuestions = 0;
            state.fifthOptionEnabled = false;
            state.disqualified = false;
            elInputCorrect.value = '';
            elInputIncorrect.value = '';
            elInputBlank.value = '';
            document.getElementById('toggle-fifth-option').checked = false;
            document.getElementById('fifth-option-panel').classList.add('hidden');
            elWarning.classList.add('hidden');

            // Sync dropdown in navbar
            const navSelect = document.getElementById('nav-exam-select');
            const mobileSelect = document.getElementById('mobile-exam-select');
            if (navSelect) navSelect.value = pageConfig.navUrl || preset.id;
            // Mobile navigation uses page URLs; do not overwrite with calculator preset IDs.

            // Update header labels
            document.getElementById('exam-title').textContent = preset.title;
            document.getElementById('exam-board-tag').textContent = preset.board;
            document.getElementById('badge-max-marks').textContent = preset.maxMarks;

            // Reset Deleted Qs & Total Qs inputs
            elInputTotal.value = state.baseQuestions;
            elInputDeleted.value = 0;

            // Show/Hide RPSC-specific controls & Cutoff Gauge
            document.getElementById('fifth-option-wrapper').classList.toggle('hidden', !preset.showRpscFeatures);
            document.getElementById('cutoff-gauge-card').classList.toggle('hidden', preset.id !== 'ras_prelims');

            // Toggle Custom Rules Panel
            const customPanel = document.getElementById('custom-rules-panel');
            if (preset.isCustom) {
                customPanel.classList.remove('hidden');
                applyCustomRules(false);
            } else {
                customPanel.classList.add('hidden');
                updateWeightLabels(preset.posLabel, preset.negLabel);
            }

            // Highlight active pill
            document.querySelectorAll('.preset-pill').forEach(btn => {
                const isSelected = btn.getAttribute('data-preset') === key;
                if (isSelected) {
                    btn.className = 'preset-pill shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all border bg-indigo-600 text-white border-indigo-600 shadow-sm flex items-center gap-2';
                } else {
                    btn.className = 'preset-pill shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all border bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600 flex items-center gap-1.5';
                }
            });

            validateAndClampAttempts('correct');
            recalculate();
        }

        /**
         * Update positive/negative weight badges across header and inputs
         */
        function updateWeightLabels(customPosLabel = null, customNegLabel = null) {
            const posDec = formatNumber(state.posMark, 4);
            const negDec = formatNumber(state.negMark, 4);

            document.getElementById('badge-pos-marks').textContent = customPosLabel || `+${posDec}`;
            document.getElementById('badge-neg-marks').textContent = customNegLabel || (state.negMark === 0 ? '0 (None)' : `-${negDec}`);
            document.getElementById('hint-pos-mark').textContent = `+${posDec}`;
            document.getElementById('hint-neg-mark').textContent = state.negMark === 0 ? '0' : `-${negDec}`;
            document.getElementById('valid-q-subtitle').textContent = `${state.validQuestions} Valid Qs`;
        }

        /**
         * Apply custom user rules when in Custom Mode
         */
        function applyCustomRules(shouldRecalc = true) {
            const rawPos = Number.parseFloat(document.getElementById('custom-pos').value);
            const rawRatio = Number.parseFloat(document.getElementById('custom-neg-ratio').value);
            const rawTotal = Number.parseInt(document.getElementById('custom-total-q').value, 10);
            const customPos = Number.isFinite(rawPos) && rawPos > 0 ? Math.max(0.01, rawPos) : 1;
            const customNegRatio = Number.isFinite(rawRatio) ? Math.max(0, Math.min(1, rawRatio)) : 0.25;
            const customTotalQ = Number.isFinite(rawTotal) ? Math.max(1, Math.min(500, rawTotal)) : 100;

            state.baseQuestions = customTotalQ;
            state.deletedQuestions = Math.min(state.deletedQuestions, Math.max(0, customTotalQ - 1));
            state.validQuestions = state.baseQuestions - state.deletedQuestions;
            state.posMark = Math.max(0.01, customPos);
            state.negRatio = customNegRatio;
            state.negMark = state.posMark * state.negRatio;
            state.maxMarks = Number((state.validQuestions * state.posMark).toFixed(2));

            elInputTotal.value = state.baseQuestions;
            elInputDeleted.value = state.deletedQuestions;
            document.getElementById('badge-max-marks').textContent = state.maxMarks;
            updateWeightLabels();

            if (shouldRecalc) {
                validateAndClampAttempts('correct');
                recalculate();
            }
        }

        /**
         * Deleted Questions Stepper & Input Handler (RPSC Normalization)
         */
        function stepDeleted(delta) {
            const current = parseInt(elInputDeleted.value, 10) || 0;
            const next = Math.max(0, Math.min(state.baseQuestions - 1, current + delta));
            elInputDeleted.value = next;
            handleDeletedInput();
        }

        function handleDeletedInput() {
            let del = parseInt(elInputDeleted.value, 10);
            if (isNaN(del) || del < 0) del = 0;
            if (del >= state.baseQuestions) del = state.baseQuestions - 1;

            elInputDeleted.value = del;
            state.deletedQuestions = del;
            state.validQuestions = state.baseQuestions - del;

            // Recompute normalized per-question weight
            if (state.proportionalMaxMarks) {
                state.posMark = state.maxMarks / state.validQuestions;
                state.negMark = state.posMark * state.negRatio;
            } else {
                state.maxMarks = Number((state.validQuestions * state.posMark).toFixed(2));
                document.getElementById('badge-max-marks').textContent = state.maxMarks;
            }

            updateWeightLabels();
            validateAndClampAttempts('correct');
            recalculate();
        }

        /**
         * Toggle lock on Base Paper Questions
         */
        function toggleTotalLock() {
            state.isTotalLocked = !state.isTotalLocked;
            const lockClosed = document.getElementById('lock-icon-closed');
            const lockOpen = document.getElementById('lock-icon-open');

            if (state.isTotalLocked) {
                elInputTotal.setAttribute('readonly', true);
                elInputTotal.classList.add('bg-slate-100', 'text-slate-700');
                elInputTotal.classList.remove('bg-white', 'text-indigo-700', 'border-indigo-400');
                lockClosed.classList.remove('hidden');
                lockOpen.classList.add('hidden');
            } else {
                elInputTotal.removeAttribute('readonly');
                elInputTotal.classList.remove('bg-slate-100', 'text-slate-700');
                elInputTotal.classList.add('bg-white', 'text-indigo-700', 'border-indigo-400');
                lockClosed.classList.add('hidden');
                lockOpen.classList.remove('hidden');
                elInputTotal.focus();
                showToast('Base Paper Questions unlocked');
            }
        }

        elInputTotal.addEventListener('input', () => {
            let val = parseInt(elInputTotal.value, 10);
            if (isNaN(val) || val < 1) val = 1;
            if (val > 500) val = 500;
            state.baseQuestions = val;
            handleDeletedInput();
        });

        /**
         * Optional RPSC 5th Option ('E') Panel Toggle & Stepper
         */
        function toggleFifthOptionPanel() {
            const checkbox = document.getElementById('toggle-fifth-option');
            const preset = EXAM_PRESETS[state.presetKey];
            const enabled = Boolean(preset && preset.showRpscFeatures && checkbox.checked);
            checkbox.checked = enabled;
            state.fifthOptionEnabled = enabled;
            document.getElementById('fifth-option-panel').classList.toggle('hidden', !enabled);
            if (!enabled) {
                elInputBlank.value = '';
                state.blankQuestions = 0;
                state.disqualified = false;
            }
            recalculate();
        }

        function stepBlank(delta) {
            const cur = parseInt(elInputBlank.value, 10) || 0;
            const next = Math.max(0, cur + delta);
            elInputBlank.value = next === 0 ? '' : next;
            recalculate();
        }

        /**
         * Stepper (+/-) button handler for Correct & Incorrect
         */
        function stepInput(field, delta) {
            const inputEl = field === 'correct' ? elInputCorrect : elInputIncorrect;
            const currentVal = parseInt(inputEl.value, 10) || 0;
            const nextVal = Math.max(0, currentVal + delta);
            inputEl.value = nextVal === 0 ? '' : nextVal;
            handleAttemptInput(field);
        }

        function handleAttemptInput(changedField) {
            validateAndClampAttempts(changedField);
            recalculate();
        }

        /**
         * Prevent negative values and ensure Correct + Incorrect <= Valid Questions
         */
        function validateAndClampAttempts(changedField) {
            let correct = Math.max(0, parseInt(elInputCorrect.value, 10) || 0);
            let incorrect = Math.max(0, parseInt(elInputIncorrect.value, 10) || 0);
            const validTotal = Math.max(0, state.validQuestions);
            const originalTotal = correct + incorrect;

            if (originalTotal > validTotal) {
                elWarning.classList.remove('hidden');
                elWarningText.textContent = `Total attempts (${originalTotal}) cannot exceed Valid Questions (${validTotal}). Auto-adjusted.`;

                // Preserve the field the user did not just edit, but cap it first.
                // This also guarantees correctness after deleted-question changes.
                if (changedField === 'correct') {
                    incorrect = Math.min(incorrect, validTotal);
                    correct = Math.min(correct, validTotal - incorrect);
                } else if (changedField === 'incorrect') {
                    correct = Math.min(correct, validTotal);
                    incorrect = Math.min(incorrect, validTotal - correct);
                } else {
                    correct = Math.min(correct, validTotal);
                    incorrect = Math.min(incorrect, validTotal - correct);
                }
            } else {
                elWarning.classList.add('hidden');
            }

            elInputCorrect.value = correct === 0 ? '' : correct;
            elInputIncorrect.value = incorrect === 0 ? '' : incorrect;
            state.correct = correct;
            state.incorrect = incorrect;
        }

        /**
         * Core Calculation Engine & UI Updater
         */
        function recalculate() {
            const { correct, incorrect, validQuestions, baseQuestions, posMark, negMark, maxMarks } = state;
            const attempted = correct + incorrect;
            const unattempted = Math.max(0, validQuestions - attempted);

            // Applicable Rajasthan OMR rule: a question with no bubble marked at all
            // Fully unmarked questions: disqualification applies above the threshold.
            let blankPenaltyCount = 0;
            state.disqualified = false;
            if (state.fifthOptionEnabled) {
                let rawBlank = Math.max(0, parseInt(elInputBlank.value, 10) || 0);
                rawBlank = Math.min(rawBlank, unattempted);
                elInputBlank.value = rawBlank === 0 ? '' : rawBlank;
                state.blankQuestions = rawBlank;

                const threshold10Pct = Math.floor(baseQuestions * 0.10);
                const statusEl = document.getElementById('fifth-option-status');
                blankPenaltyCount = rawBlank;
                state.disqualified = rawBlank > threshold10Pct;

                if (state.disqualified) {
                    statusEl.innerHTML = `<span class="text-rose-700 font-bold">Disqualification threshold exceeded:</span> ${rawBlank} fully unmarked questions; the limit is ${threshold10Pct} (${threshold10Pct} is 10% of ${baseQuestions}). ${pageConfig.blankDeductionText} applies to <strong>all ${rawBlank}</strong> fully unmarked questions.`;
                } else if (rawBlank > 0) {
                    statusEl.innerHTML = `<span class="text-amber-700 font-bold">Blank-question penalty:</span> ${rawBlank} fully unmarked questions. Each costs one-third of its question value (${formatNumber(posMark / 3, 4)} marks). The disqualification threshold is more than ${threshold10Pct} fully unmarked questions.`;
                } else {
                    statusEl.innerHTML = `<span class="text-emerald-700 font-semibold">No fully blank questions:</span> No blank-question deduction. More than ${threshold10Pct} fully unmarked questions would trigger disqualification.`;
                }
            } else {
                state.blankQuestions = 0;
                elInputBlank.value = '';
            }

            // Exact floating point arithmetic
            const positiveMarks = correct * posMark;
            const wrongMarks = incorrect * negMark;
            const blankPenaltyMarks = blankPenaltyCount * (posMark * (1 / 3));
            const totalNegativeMarks = wrongMarks + blankPenaltyMarks;
            const netScore = positiveMarks - totalNegativeMarks;

            // Percentages
            const accuracy = attempted > 0 ? (correct / attempted) * 100 : 0;
            const attemptRate = validQuestions > 0 ? (attempted / validQuestions) * 100 : 0;
            const scorePercent = maxMarks > 0 ? (netScore / maxMarks) * 100 : 0;

            // Update Input Badges
            document.getElementById('live-pos-badge').textContent = `+${positiveMarks.toFixed(2)}`;
            document.getElementById('live-neg-badge').textContent = `-${totalNegativeMarks.toFixed(2)}`;

            // Update Attempt Stats
            document.getElementById('stat-attempted').textContent = attempted;
            document.getElementById('stat-unattempted').textContent = unattempted;
            document.getElementById('stat-attempt-rate').textContent = `${attemptRate.toFixed(1)}%`;

            // Update Scorecard Results (both 2-decimal RPSC rounded & 4-decimal exact)
            const elNetScore = document.getElementById('result-net-score');
            elNetScore.textContent = netScore.toFixed(2);
            if (netScore < 0) {
                elNetScore.classList.remove('text-slate-900');
                elNetScore.classList.add('text-rose-600');
            } else {
                elNetScore.classList.add('text-slate-900');
                elNetScore.classList.remove('text-rose-600');
            }

            document.getElementById('result-max-marks').textContent = maxMarks;
            document.getElementById('score-percentage-pill').textContent = `${scorePercent.toFixed(2)}% Marks`;
            document.getElementById('result-four-decimal').textContent = `Exact: ${netScore.toFixed(4)}`;

            document.getElementById('result-positive').textContent = `+${positiveMarks.toFixed(2)}`;
            document.getElementById('result-negative').textContent = `-${totalNegativeMarks.toFixed(2)}`;

            document.getElementById('result-pos-formula').textContent = `${correct} × ${formatNumber(posMark, 4)}`;
            document.getElementById('result-neg-formula').textContent = blankPenaltyCount > 0
                ? `${incorrect} wrong + ${blankPenaltyCount} blank`
                : `${incorrect} × ${formatNumber(negMark, 4)}`;

            // Exact fraction note for RAS Prelims
            const elFractionNote = document.getElementById('result-exact-fraction');
            if (state.presetKey === 'ras_prelims' && state.deletedQuestions === 0 && state.baseQuestions === 150 && blankPenaltyCount === 0) {
                const numerator = (correct * 12) - (incorrect * 4);
                elFractionNote.textContent = `Fraction: ${numerator}/9`;
            } else if (state.deletedQuestions > 0) {
                elFractionNote.textContent = `${state.deletedQuestions} Q(s) deleted`;
            } else {
                elFractionNote.textContent = `${validQuestions} valid Qs`;
            }

            // Accuracy & Visual Progress Bar
            document.getElementById('result-accuracy').textContent = `${accuracy.toFixed(1)}%`;
            const pctRight = validQuestions > 0 ? (correct / validQuestions) * 100 : 0;
            const pctWrong = validQuestions > 0 ? (incorrect / validQuestions) * 100 : 0;
            const pctLeft = Math.max(0, 100 - pctRight - pctWrong);

            document.getElementById('bar-correct').style.width = `${pctRight}%`;
            document.getElementById('bar-incorrect').style.width = `${pctWrong}%`;
            document.getElementById('bar-unattempted').style.width = `${pctLeft}%`;

            document.getElementById('legend-right').textContent = correct;
            document.getElementById('legend-wrong').textContent = incorrect;
            document.getElementById('legend-left').textContent = unattempted;

            // Update RAS Prelims Historical Cutoff Gauge
            if (state.presetKey === 'ras_prelims') {
                const clampedPct = Math.max(0, Math.min(100, (netScore / 200) * 100));
                document.getElementById('cutoff-user-marker').style.width = `${clampedPct}%`;
                const statusBadge = document.getElementById('cutoff-status-badge');

                if (state.disqualified) {
                    statusBadge.textContent = 'Disqualified: OMR blank limit';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700';
                } else if (attempted === 0) {
                    statusBadge.textContent = 'Awaiting Score';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600';
                } else if (netScore >= 102) {
                    statusBadge.textContent = 'Above displayed historical references';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700';
                } else if (netScore >= 85) {
                    statusBadge.textContent = 'Within upper historical reference range';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700';
                } else if (netScore >= 75) {
                    statusBadge.textContent = 'Within lower historical reference range';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800';
                } else {
                    statusBadge.textContent = 'Below displayed historical references';
                    statusBadge.className = 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700';
                }
            }
        }

        /**
         * Explicit Calculate button feedback & mobile scroll to result card
         */
        function calculateAndHighlight() {
            recalculate();
            const dashboard = document.getElementById('results-dashboard');
            dashboard.classList.add('ring-4', 'ring-indigo-500/20');
            setTimeout(() => {
                dashboard.classList.remove('ring-4', 'ring-indigo-500/20');
            }, 600);

            if (window.innerWidth < 1024) {
                dashboard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            showToast('Score updated!');
        }

        /**
         * Reset inputs to zero
         */
        function resetCalculator() {
            elInputCorrect.value = '';
            elInputIncorrect.value = '';
            elInputBlank.value = '';
            elInputDeleted.value = 0;
            state.correct = 0;
            state.incorrect = 0;
            state.blankQuestions = 0;
            state.disqualified = false;
            handleDeletedInput();
            elWarning.classList.add('hidden');
            elInputCorrect.focus();
            showToast('Calculator reset');
        }

        /**
         * Copy formatted scorecard text to clipboard
         */
        async function copyResultSummary() {
            const examName = document.getElementById('exam-title').textContent;
            const netScore = document.getElementById('result-net-score').textContent;
            const exactFour = document.getElementById('result-four-decimal').textContent;
            const maxMarks = state.maxMarks;
            const pos = document.getElementById('result-positive').textContent;
            const neg = document.getElementById('result-negative').textContent;
            const acc = document.getElementById('result-accuracy').textContent;
            const unattempted = Math.max(0, state.validQuestions - (state.correct + state.incorrect));

            const lines = [
                `📊 *${examName} — Scorecard*`,
                `✅ Correct: ${state.correct} (${pos})`,
                `❌ Incorrect: ${state.incorrect} (${neg})`,
                `⚪ Unattempted: ${unattempted}`,
                state.fifthOptionEnabled ? `⬜ Completely unmarked: ${state.blankQuestions}` : null,
                state.disqualified ? `⛔ OMR status: Disqualified (more than 10% fully unmarked)` : null,
                state.deletedQuestions > 0 ? `🗑️ Deleted Qs Normalized: ${state.deletedQuestions}` : null,
                `🎯 Accuracy: ${acc}`,
                `🏆 *Net Score: ${netScore} / ${maxMarks}* (${exactFour})`,
                `Calculated via https://markscalc.online`
            ].filter(Boolean);

            const summaryText = lines.join('\n');

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(summaryText);
                } else {
                    const tempTextarea = document.createElement('textarea');
                    tempTextarea.value = summaryText;
                    tempTextarea.setAttribute('readonly', '');
                    tempTextarea.style.position = 'fixed';
                    tempTextarea.style.opacity = '0';
                    document.body.appendChild(tempTextarea);
                    tempTextarea.select();
                    const copied = document.execCommand('copy');
                    document.body.removeChild(tempTextarea);
                    if (!copied) throw new Error('Clipboard copy command was rejected');
                }
                showToast('Scorecard copied! Ready to paste in WhatsApp/Telegram.');
            } catch (err) {
                showToast('Unable to copy automatically. Please select and copy the scorecard manually.');
            }
        }

        /**
         * Helper: Format numbers cleanly without trailing zeroes if integer
         */
        function formatNumber(num, decimals = 2) {
            return Number.isInteger(num) ? num.toString() : num.toFixed(decimals);
        }

        /**
         * Helper: Non-intrusive toast notification
         */
        let toastTimer = null;
        function showToast(message) {
            const toast = document.getElementById('toast');
            const msgEl = document.getElementById('toast-message');
            msgEl.textContent = message;

            toast.classList.remove('translate-y-24', 'opacity-0');
            toast.classList.add('translate-y-0', 'opacity-100');

            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toast.classList.add('translate-y-24', 'opacity-0');
                toast.classList.remove('translate-y-0', 'opacity-100');
            }, 2600);
        }

        /**
         * Helper: Smooth scroll to calculator
         */
        function scrollToCalc() {
            document.getElementById('calculator').scrollIntoView({ behavior: 'smooth' });
        }

        /**
         * FAQ Accordion Toggle
         */
        function toggleFaq(buttonEl) {
            const answerEl = buttonEl.nextElementSibling;
            const chevronEl = buttonEl.querySelector('.faq-chevron');
            const isHidden = answerEl.classList.contains('hidden');

            // Close others for clean single-open accordion feel
            document.querySelectorAll('.faq-answer').forEach(el => el.classList.add('hidden'));
            document.querySelectorAll('.faq-chevron').forEach(el => el.classList.remove('rotate-180'));

            if (isHidden) {
                answerEl.classList.remove('hidden');
                chevronEl.classList.add('rotate-180');
            }
        }

        /**
         * Mobile Menu Toggle
         */
        document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
            const menu = document.getElementById('mobile-menu');
            const isExpanded = document.getElementById('mobile-menu-btn').getAttribute('aria-expanded') === 'true';
            menu.classList.toggle('hidden');
            document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', String(!isExpanded));
        });

        // Close mobile menu when clicking a link
        document.querySelectorAll('#mobile-menu a').forEach(link => {
            link.addEventListener('click', () => {
                document.getElementById('mobile-menu').classList.add('hidden');
                document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'false');
            });
        });

        // Initialize default RAS Prelims state on page load
        window.addEventListener('DOMContentLoaded', () => {
            selectPreset(pageConfig.initialPreset);
        });
