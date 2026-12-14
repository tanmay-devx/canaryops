import { iconHtml } from './icons.js';

/**
 * Interactive 1-5 Star Rating widget.
 */
export function createStarRating({ value = 0, name = 'rating', onChange }) {
  let currentValue = Number(value) || 0;

  const container = document.createElement('div');
  container.className = 'star-rating-group';
  container.setAttribute('role', 'radiogroup');
  container.setAttribute('aria-label', 'Course and instructor rating');

  const hiddenInput = document.createElement('input');
  hiddenInput.type = 'hidden';
  hiddenInput.name = name;
  hiddenInput.value = currentValue ? String(currentValue) : '';
  container.appendChild(hiddenInput);

  const labelSpan = document.createElement('span');
  labelSpan.className = 'muted';
  labelSpan.style.fontSize = '0.8125rem';
  labelSpan.style.marginLeft = '0.375rem';

  const buttons = [];

  const updateUI = (hoverVal = 0) => {
    const displayVal = hoverVal || currentValue;
    buttons.forEach((btn, idx) => {
      const starNum = idx + 1;
      const active = starNum <= displayVal;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', starNum === currentValue ? 'true' : 'false');
    });
    labelSpan.textContent = currentValue ? `${currentValue} / 5` : 'Select rating';
  };

  for (let i = 1; i <= 5; i += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'star-btn';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`);
    btn.innerHTML = iconHtml('star', { size: 17 });

    btn.addEventListener('mouseenter', () => updateUI(i));
    btn.addEventListener('mouseleave', () => updateUI(0));
    btn.addEventListener('click', () => {
      currentValue = i;
      hiddenInput.value = String(i);
      updateUI(0);
      if (onChange) onChange(i);
    });

    buttons.push(btn);
    container.appendChild(btn);
  }

  container.appendChild(labelSpan);
  updateUI(0);

  return {
    element: container,
    getValue: () => currentValue,
    setValue: (val) => {
      currentValue = Number(val) || 0;
      hiddenInput.value = currentValue ? String(currentValue) : '';
      updateUI(0);
    },
  };
}
