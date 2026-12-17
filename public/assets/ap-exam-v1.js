// The 1–5 scale below uses editable practice thresholds, independent of section weights.
(() => {
  const get = id => document.getElementById(id);
  const form = get('scores');
  const fields = Array.from(form.querySelectorAll('[data-weight]'));
  const cuts = Array.from(document.querySelectorAll('[data-cut]'));
  const weights = fields.map(el => Number(el.dataset.weight));
  const maxima = fields.map(el => Number(el.max));
  const sliders = fields.map(el => get(el.id + '-slider'));
  const fmt = value => value.toFixed(2);
  const ceil = value => Math.ceil(value - 1e-9);
  const result = get('result');
  function line(content, style = '') {
    const el = document.createElement('p');
    el.className = style;
    el.textContent = content;
    result.append(el);
  }
  function update() {
    result.replaceChildren();
    const thresholds = cuts.map(el => el.valueAsNumber);
    if (cuts.some((el,i) => !el.validity.valid || (i && thresholds[i] <= thresholds[i-1]))) {
      line('Set the minimum scores for 2 through 5 in increasing order, from 1 to 100.');
      return;
    }
    const invalid = fields.find(el => el.validity.badInput || (el.value !== '' && !el.validity.valid));
    if (invalid) {
      line(invalid.dataset.label + ' needs a whole number from 0 to ' + invalid.max + '.');
      return;
    }
    const missing = fields.filter(el => el.value === '');
    if (missing.length === fields.length) {
      line('Enter a score or load the example. Use zero for a question you skipped.');
      return;
    }
    const points = fields.map((el,i) => Number(el.value) * weights[i] / maxima[i]);
    const total = points.reduce((sum,n) => sum+n,0);
    const target = Number(get('target').value);
    const gap = thresholds[target-2] - total;
    if (missing.length) {
      const available = missing.reduce((sum,el) => sum + Number(el.dataset.weight),0);
      line('Possible composite: ' + fmt(total) + '–' + fmt(total+available) + ' / 100','font-bold');
      if (gap > available+1e-9) line('A ' + target + ' needs a higher score in at least one completed section under these assumptions.');
      else if (gap <= 1e-9) line('You already meet the practice target. Finish the remaining fields for a complete breakdown.');
      else if (missing.length === 1) {
        const el = missing[0];
        line('For a ' + target + ', aim for at least ' + ceil(gap*Number(el.max)/Number(el.dataset.weight)) + '/' + el.max + ' on ' + el.dataset.label + '.');
      } else line('For a ' + target + ', earn ' + fmt(gap) + ' more weighted points across the ' + missing.length + ' remaining fields.');
      return;
    }
    const grade = n => 1 + thresholds.filter(t => n+1e-9 >= t).length;
    line('Estimated AP score · practice scale','text-sm font-semibold');
    line(grade(total) + ' / 5','text-4xl font-extrabold text-indigo-700');
    line('Weighted composite: ' + fmt(total) + ' / 100','font-bold');
    line(fields.map((el,i) => el.dataset.label + ' ' + fmt(points[i])).join(' · '));
    if (gap <= 1e-9) line('Target reached. You are ' + fmt(Math.max(0,-gap)) + ' weighted points above the minimum for a ' + target + '.');
    else {
      const options = fields.map((el,i) => {
        const need = ceil(gap * maxima[i] / weights[i]);
        return need + Number(el.value) <= maxima[i] ? el.dataset.label + ' +' + need : null;
      }).filter(Boolean);
      line('Gap to a ' + target + ': ' + fmt(gap) + ' weighted points. ' + (options.length ? 'Any one of these raw-score increases would close it: ' + options.join(' or ') + '.' : 'Combine improvements across multiple sections.'));
    }
    if (grade(total-3) !== grade(total+3)) line('Sensitivity check: shifting the practice boundaries by 3 points either way gives a ' + grade(total-3) + '–' + grade(total+3) + ' range.');
  }
  fields.forEach((el,i) => {
    sliders[i].oninput = () => {el.value = sliders[i].value;};
    el.oninput = () => {sliders[i].value = el.validity.valid ? el.value : 0;};
  });
  form.oninput = update;
  cuts.forEach(el => {el.oninput = update;});
  form.onsubmit = e => e.preventDefault();
  form.onreset = () => setTimeout(update,0);
  get('example').onclick = () => {
    fields.forEach((el,i) => {el.value = sliders[i].value = el.dataset.example;});
    update();
  };
  update();
})();
