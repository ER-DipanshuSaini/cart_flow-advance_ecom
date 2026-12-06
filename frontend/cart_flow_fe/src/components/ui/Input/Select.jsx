import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import './Input.css';

export default function Select({
  label,
  id,
  name,
  options = [],
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  required = false,
  searchable = true,
  placeholder = 'Select...',
  className = '',
  ...props
}) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState(null);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    setDropdownStyle({
      position: 'fixed',
      left: `${rect.left}px`,
      width: `${Math.max(rect.width, 180)}px`,
      ...(openUpward
        ? { bottom: `${window.innerHeight - rect.top + 6}px` }
        : { top: `${rect.bottom + 6}px` }),
    });
  }, []);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value ?? '')),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = isFiltering ? query.trim().toLowerCase() : '';
    if (!q) return options;
    return options.filter((opt) =>
      String(opt.label ?? '').toLowerCase().includes(q)
    );
  }, [options, query, isFiltering]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e) => {
      const inWrapper = wrapperRef.current && wrapperRef.current.contains(e.target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(e.target);
      if (!inWrapper && !inDropdown) {
        setOpen(false);
        setIsFiltering(false);
        setQuery('');
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setIsFiltering(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  const handleOpen = () => {
    if (disabled) return;
    if (!open) {
      setOpen(true);
      setIsFiltering(false);
      setQuery(selectedOption && selectedOption.value !== '' ? selectedOption.label : '');
    }
  };

  const handleInputChange = (e) => {
    if (!searchable) return;
    setQuery(e.target.value);
    setIsFiltering(true);
    if (!open) setOpen(true);
  };

  const handleSelect = (opt) => {
    onChange?.({
      target: {
        value: opt.value,
        name,
        id: selectId,
      },
    });
    setOpen(false);
    setIsFiltering(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && open && filteredOptions.length > 0) {
      e.preventDefault();
      handleSelect(filteredOptions[0]);
    }
  };

  const selectedDisplay =
    selectedOption && selectedOption.value !== '' ? selectedOption.label : '';
  const inputValue = open && searchable ? (isFiltering ? query : selectedDisplay) : selectedDisplay;
  const resolvedPlaceholder =
    selectedOption && selectedOption.value === '' ? selectedOption.label : placeholder;

  return (
    <div className={`cf-ui-form-group ${className}`} ref={wrapperRef}>
      {label && (
        <label htmlFor={selectId} className="cf-ui-label">
          {label} {required && <span className="cf-ui-required">*</span>}
        </label>
      )}
      <div className="cf-ui-select-wrapper">
        <input
          ref={inputRef}
          type="text"
          id={selectId}
          name={name}
          disabled={disabled}
          readOnly={!searchable}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          placeholder={resolvedPlaceholder}
          value={inputValue}
          onFocus={(e) => {
            handleOpen();
            if (searchable) e.target.select();
          }}
          onClick={handleOpen}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className={`cf-ui-select cf-ui-select-trigger ${open ? 'is-open' : ''} ${error ? 'has-error' : ''}`}
          autoComplete="off"
          {...props}
        />
        <ChevronDown
          size={15}
          className={`cf-ui-select-arrow ${open ? 'is-open' : ''}`}
        />

        {open &&
          dropdownStyle &&
          createPortal(
            <div
              ref={dropdownRef}
              className="cf-ui-select-dropdown"
              style={dropdownStyle}
              role="listbox"
            >
              <div className="cf-ui-select-options">
                {filteredOptions.length === 0 ? (
                  <div className="cf-ui-select-empty">No matching options</div>
                ) : (
                  filteredOptions.map((opt) => {
                    const isSelected = String(opt.value) === String(value ?? '');
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`cf-ui-select-option ${isSelected ? 'is-selected' : ''}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(opt)}
                      >
                        <span className="cf-ui-select-option-label">{opt.label}</span>
                        {isSelected && <Check size={14} className="cf-ui-select-option-check" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>,
            document.body
          )}
      </div>
      {error && <span className="cf-ui-field-error">{error}</span>}
      {!error && helperText && <span className="cf-ui-field-hint">{helperText}</span>}
    </div>
  );
}
