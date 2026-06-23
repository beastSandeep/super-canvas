/**
 * BeastUI - A lightweight, reusable UI library for creative applications.
 * Optimized for professional, high-density interfaces.
 */
class BeastUI {
    /**
     * Create a standard property group (accordion-like)
     */
    static createFolder(container, title) {
        const folder = document.createElement('div');
        folder.className = 'ui-folder';
        
        const header = document.createElement('div');
        header.className = 'ui-folder-header';
        header.innerHTML = `<span class="ui-arrow" style="font-size:8px; margin-right:6px; opacity:0.5;">▼</span> ${title}`;
        
        const content = document.createElement('div');
        content.className = 'ui-folder-content';
        
        header.onclick = () => {
            const isOpen = content.style.display !== 'none';
            content.style.display = isOpen ? 'none' : 'block';
            header.querySelector('.ui-arrow').innerHTML = isOpen ? '▶' : '▼';
        };
        
        folder.appendChild(header);
        folder.appendChild(content);
        container.appendChild(folder);
        
        return content;
    }

    /**
     * Add a slider property
     */
    /**
     * Create a rich hierarchy tree item
     */
    static createTreeItem(container, name, type, isActive, onSelect, onToggleVisibility, isVisible = true) {
        const item = document.createElement('div');
        item.className = `tree-item ${isActive ? 'active' : ''}`;
        
        // Type Icon mapping
        const icons = {
            'rect': '<svg viewBox="0 0 24 24"><path d="M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z"/></svg>',
            'circle': '<svg viewBox="0 0 24 24"><path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>',
            'text': '<svg viewBox="0 0 24 24"><path d="M13 12h7v1.5h-7zm0-2.5h7V11h-7zm0 5h7V16h-7zM21 4H3c-1.1 0-2 .9-2 2v13c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM3 19V6h8v13H3z"/></svg>'
        };

        const typeIcon = icons[type] || icons['rect'];
        
        item.innerHTML = `
            <div class="tree-item-main">
                <span class="tree-type-icon">${typeIcon}</span>
                <span class="tree-label">${name}</span>
            </div>
            <div class="tree-item-actions">
                <button class="visibility-toggle ${isVisible ? '' : 'hidden'}">
                    <svg class="eye-open" viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                    <svg class="eye-closed" viewBox="0 0 24 24"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.82l2.92 2.92c1.51-1.26 2.7-2.89 3.44-4.74-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></button>
            </div>
        `;

        item.querySelector('.tree-item-main').onclick = onSelect;
        item.querySelector('.visibility-toggle').onclick = (e) => {
            e.stopPropagation();
            const btn = e.currentTarget;
            const hidden = btn.classList.toggle('hidden');
            if (onToggleVisibility) onToggleVisibility(!hidden);
        };

        container.appendChild(item);
        return item;
    }

    static addSlider(container, label, value, min, max, step, onChange) {
        const row = this._createRow(container, label);
        
        const inputContainer = document.createElement('div');
        inputContainer.className = 'ui-input-container';
        inputContainer.style.display = 'flex';
        inputContainer.style.alignItems = 'center';
        inputContainer.style.gap = '8px';
        
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = min;
        slider.max = max;
        slider.step = step || 1;
        slider.value = value;
        
        const number = document.createElement('input');
        number.type = 'number';
        number.value = value;
        number.className = 'ui-number-input';
        number.style.width = '45px';

        slider.oninput = (e) => {
            number.value = e.target.value;
            if (onChange) onChange(parseFloat(e.target.value));
        };
        
        number.oninput = (e) => {
            slider.value = e.target.value;
            if (onChange) onChange(parseFloat(e.target.value));
        };

        inputContainer.appendChild(slider);
        inputContainer.appendChild(number);
        row.appendChild(inputContainer);
        
        return { slider, number };
    }

    /**
     * Add a boolean property (toggle)
     */
    static addBoolean(container, label, value, onChange) {
        const row = this._createRow(container, label);
        
        const toggle = document.createElement('div');
        toggle.className = `ui-toggle ${value ? 'active' : ''}`;
        toggle.onclick = () => {
            const isActive = toggle.classList.toggle('active');
            if (onChange) onChange(isActive);
        };
        
        row.appendChild(toggle);
        return toggle;
    }

    /**
     * Add a string property
     */
    static addString(container, label, value, onChange) {
        const row = this._createRow(container, label);
        
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'ui-text-input';
        input.value = value;
        input.oninput = (e) => {
            if (onChange) onChange(e.target.value);
        };
        
        row.appendChild(input);
        return input;
    }

    /**
     * Add a select/dropdown property
     */
    static addSelect(container, label, options, value, onChange) {
        const row = this._createRow(container, label);
        const select = document.createElement('select');
        select.className = 'ui-text-input'; // Reuse styling
        select.style.width = '100%';
        
        options.forEach(opt => {
            const el = document.createElement('option');
            el.value = opt.value;
            el.innerText = opt.label;
            if (opt.value === value) el.selected = true;
            select.appendChild(el);
        });

        select.onchange = (e) => {
            if (onChange) onChange(e.target.value);
        };

        row.appendChild(select);
        return select;
    }

    /**
     * Add a color property
     */
    static addColor(container, label, value, onChange) {
        const row = this._createRow(container, label);
        
        const input = document.createElement('input');
        input.type = 'color';
        input.className = 'ui-color-input';
        input.style.border = 'none';
        input.style.background = 'none';
        input.style.width = '24px';
        input.style.height = '24px';
        input.style.padding = '0';
        input.style.cursor = 'pointer';
        input.value = value;
        input.oninput = (e) => {
            if (onChange) onChange(e.target.value);
        };
        
        row.appendChild(input);
        return input;
    }

    /**
     * Add a button
     */
    static addButton(container, label, onClick, className = '') {
        const row = document.createElement('div');
        row.className = 'ui-row';
        row.style.justifyContent = 'center';
        row.style.padding = '12px 16px';
        
        const btn = document.createElement('button');
        btn.className = `ui-button ${className}`;
        btn.innerText = label;
        btn.onclick = onClick;
        
        row.appendChild(btn);
        container.appendChild(row);
        return btn;
    }

    static _createRow(container, labelText) {
        const row = document.createElement('div');
        row.className = 'ui-row';
        
        const label = document.createElement('label');
        label.innerText = labelText;
        
        row.appendChild(label);
        container.appendChild(row);
        return row;
    }
}

window.BeastUI = BeastUI;
