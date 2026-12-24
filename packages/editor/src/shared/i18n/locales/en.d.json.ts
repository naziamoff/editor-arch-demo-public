// Generated from en.json by scripts/generate-messages-types.mjs: do not edit, run `pnpm i18n:types`.
declare const messages: {
  "toolbar": {
    "tools": "Tools";
    "changes": "Changes";
    "view": "View";
    "select": "Select";
    "selectDescription": "Select and edit text, highlights and shapes";
  };
  "pages": {
    "label": "Pages";
    "show": "Show pages";
    "hide": "Hide pages";
    "position": "Pages {page, number} / {total, number}";
  };
  "addText": {
    "toolLabel": "Add text";
    "toolDescription": "Click anywhere on the page and type";
    "placeholder": "Type text";
  };
  "editText": {
    "placeholder": "New text";
  };
  "shapes": {
    "toolLabel": "Shapes";
    "toolDescription": "Rectangles, ellipses, lines and arrows";
    "kindLabel": "Shape";
    "rect": "Rectangle";
    "ellipse": "Ellipse";
    "line": "Line";
    "arrow": "Arrow";
    "fill": "Fill";
    "stroke": "Stroke";
    "strokeWidth": "Stroke width, pt";
    "cornerRadius": "Corner radius, pt";
    "cursorTip": {
      "rect": "Click or drag to add a rectangle";
      "ellipse": "Click or drag to add an ellipse";
      "line": "Click or drag to add a line";
      "arrow": "Click or drag to add an arrow";
    };
  };
  "color": {
    "none": "No fill";
    "any": "Any colour";
    "hex": "Hex colour";
  };
  "numberField": {
    "presets": "Presets";
  };
  "draw": {
    "toolLabel": "Draw";
    "toolDescription": "Freehand pen, marker and highlighter";
    "brushLabel": "Brush";
    "pen": "Pen";
    "marker": "Marker";
    "highlighter": "Highlighter · text stays readable";
    "eraser": "Eraser · removes whole strokes";
    "colorLabel": "Brush colour";
    "customColor": "Custom colour";
    "color": "Colour";
    "width": "Thickness, pt";
    "opacity": "Opacity";
  };
  "highlight": {
    "toolLabel": "Highlight";
    "toolDescription": "Mark text or an area of the page";
    "textMode": "Text";
    "areaMode": "Area";
    "modeLabel": "Highlight mode";
  };
  "toolPreset": {
    "colorLabel": "Colour";
    "customColorLabel": "Custom colour";
  };
  "deleteObject": {
    "label": "Delete";
  };
  "history": {
    "undo": "Undo";
    "redo": "Redo";
  };
  "zoom": {
    "in": "Zoom in";
    "out": "Zoom out";
    "reset": "Reset zoom";
  };
  "pageView": {
    "renderCount": "renders: {count, number}";
  };
  "thumbnails": {
    "objectCount": "objects: {count, number}";
  };
  "functional": {
    "railLabel": "Tool blocks";
    "switchLabel": "Tool block";
    "edit": {
      "label": "Edit";
      "description": "Text, shapes, drawing and highlights";
    };
    "sign": {
      "label": "Sign";
      "description": "Signature, initials and the date";
      "hintTitle": "Sign tools are here";
      "hint": "Place your signature, initials or the date. They stay on the page when you leave Sign.";
    };
    "hintClose": "Got it";
    "fields": {
      "label": "Fields";
      "description": "Add form fields anyone can fill in";
      "hintTitle": "Form fields are here";
      "hint": "Add fields of your own: the PDF you save can be filled in in any viewer.";
    };
    "organize": {
      "label": "Organize";
      "description": "Turn, delete and reorder pages";
    };
    "protect": {
      "label": "Protect";
      "description": "Set a password to open the file";
      "hintTitle": "Protect the file here";
      "hint": "Set a password: the PDF you save opens only with it.";
    };
  };
  "signDate": {
    "toolLabel": "Date";
    "toolDescription": "Add the date next to a signature";
    "cursorTip": "Click to add the date";
    "formatLabel": "Date format";
    "fontSize": "Font size, pt";
  };
  "signature": {
    "dialogTitle": "Your signature";
    "close": "Close";
    "tabsLabel": "How to make the signature";
    "tab": {
      "draw": "Draw";
      "type": "Type";
      "upload": "Upload";
    };
    "drawHint": "Sign here";
    "clear": "Clear";
    "colorLabel": "Ink colour";
    "color": {
      "black": "Black";
      "blue": "Blue";
      "red": "Red";
    };
    "typeLabel": "Signature text";
    "typePlaceholder": "Your name";
    "styleLabel": "Handwriting style";
    "uploadPick": "Choose an image";
    "uploadHint": "Drop a PNG or JPEG up to 5 MB here. Dark ink on a light background works best.";
    "uploadWrongType": "A PNG or JPEG image is needed";
    "uploadTooLarge": "The file is larger than 5 MB";
    "uploadNoInk": "No dark ink was found in the image";
    "uploadFailed": "The image could not be read";
    "cancel": "Cancel";
    "use": "Use";
  };
  "signSignature": {
    "toolLabel": "Signature";
    "toolDescription": "Draw, type or upload a signature and place it";
    "cursorTip": "Click to place your signature";
    "saved": "Saved signature";
    "change": "Change";
    "create": "Create a signature";
  };
  "signInitials": {
    "toolLabel": "Initials";
    "toolDescription": "Place your initials, on this page or on every page";
    "cursorTip": "Click to place your initials";
    "cursorTipAllPages": "Click to place your initials on every page";
    "saved": "Saved initials";
    "change": "Change";
    "create": "Create initials";
    "allPages": "On every page";
    "dialogTitle": "Your initials";
    "typePlaceholder": "AB";
  };
  "formField": {
    "kind": {
      "text": "Text";
      "checkbox": "Checkbox";
      "radio": "Radio";
      "dropdown": "Dropdown";
      "date": "Date";
      "signature": "Signature";
    };
    "defaultName": "{kind} {ordinal, number}";
  };
  "addFields": {
    "toolLabel": "Add fields";
    "toolDescription": "Add fields a reader fills in";
    "panelNote": "Drag a field to its place on the page, or click it and then the page.";
    "kindListLabel": "Field types";
    "kindCardLabel": "Add a {kind} field";
    "cursorTip": {
      "text": "Click to add a text field";
      "checkbox": "Click to add a checkbox";
      "radio": "Click to add a radio button";
      "dropdown": "Click to add a dropdown";
      "date": "Click to add a date field";
      "signature": "Click to add a signature field";
    };
    "bar": {
      "required": "Required";
      "fontSize": "Font size";
      "fontSizeAuto": "Auto";
      "duplicate": "Duplicate";
    };
    "list": {
      "title": "Fields in this file";
      "page": "Page {number, number}";
      "delete": "Delete {name}";
    };
    "settings": {
      "title": {
        "text": "Text field";
        "checkbox": "Checkbox";
        "radio": "Radio button";
        "dropdown": "Dropdown";
        "date": "Date field";
        "signature": "Signature field";
      };
      "back": "All fields";
      "name": "Name";
      "hint": "Hint";
      "hintPlaceholder": "What to write here";
      "multiline": "Several lines";
      "required": "Required";
      "group": "Group";
      "groupName": "Group {number, number}";
      "groupButtons": "{count, plural, one {# button} other {# buttons}}";
      "newGroup": "New group";
      "groupNote": "Only one button of a group can be chosen.";
      "loneNote": "One button alone can’t be a choice. Add another with the plus on the page.";
      "options": "Options";
      "optionPlaceholder": "Option {number, number}";
      "addOption": "Add option";
      "deleteOption": "Delete {option}";
      "dateFormat": "Format";
      "dateFormatNote": "The reader types a date; the form writes it this way.";
    };
    "groupFrame": {
      "addOption": "Add an option to {group}";
      "move": "Drag to move {group}";
    };
  };
  "toolPanel": {
    "close": "Close";
  };
  "fillFields": {
    "toolLabel": "Fill in";
    "toolDescription": "Fill in the form, field by field";
    "previous": "Previous field";
    "next": "Next field";
    "position": "{number, number} of {total, number}";
    "groupName": "Group {number, number}";
    "clearAll": "Clear all";
    "finish": "Finish";
    "noFields": "No fields to fill in yet. Put them on the page with Add fields.";
    "requiredLeft": "{count, plural, one {# required field is still empty} other {# required fields are still empty}}";
    "show": "Show";
    "choose": "Choose";
    "signHere": "Sign here";
    "dateError": "Write it as {format}";
    "openCalendar": "Open the calendar";
    "calendar": "Calendar";
    "previousMonth": "Previous month";
    "nextMonth": "Next month";
  };
  "password": {
    "toolLabel": "Password";
    "toolDescription": "Ask for a password to open the file";
    "options": "Password options";
    "passwordLabel": "Password";
    "newPasswordLabel": "New password";
    "show": "Show password";
    "hide": "Hide password";
    "set": "Set password";
    "change": "Change password";
    "cancel": "Cancel";
    "remove": "Remove password";
    "note": "Anyone who opens the file will need it. It can’t be recovered if forgotten.";
    "state": "The file asks for a password to open";
  };
  "passwordGate": {
    "title": "This file is protected";
    "label": "Enter the password to open it";
    "placeholder": "Password";
    "show": "Show password";
    "hide": "Hide password";
    "unlock": "Unlock";
    "incorrect": "Incorrect password. Check for typos and try again.";
  };
  "detectFields": {
    "toolLabel": "Detect fields";
    "toolDescription": "Find the blanks of the file and make them fields";
    "note": "Turn off what isn’t a field, here or on the page.";
    "all": "All places";
    "foundCount": "{count, plural, one {# place found} other {# places found}}";
    "page": "Page {number, number}";
    "add": "{count, plural, =0 {Nothing to add} one {Add # field} other {Add # fields}}";
    "placeIn": "{name}: will be added";
    "placeOut": "{name}: left out";
    "noneTitle": "No places found";
    "noneText": "This file has no blank lines or boxes. You can put fields on it yourself with Add fields.";
    "nothingNewTitle": "Nothing new here";
    "nothingNewText": "Every place to fill in already has a field.";
    "added": "{count, plural, one {# field added.} other {# fields added.}} Fill them in with Fill in, or set them up in Add fields.";
  };
  "rotatePages": {
    "label": "Rotate";
    "description": "Turn the selected pages a quarter clockwise";
    "pageLabel": "Rotate page";
  };
  "deletePages": {
    "label": "Delete";
    "description": "Delete the selected pages";
    "pageLabel": "Delete page";
    "lastPage": "A document keeps at least one page";
  };
  "pageGrid": {
    "label": "Pages";
    "page": "Page {number, number}";
    "pageDescription": "Double-click to open it in Edit";
    "moveDescription": "Drag it, or press Alt with an arrow, to move it.";
    "select": "Select page {number, number}";
    "actions": "Page {number, number} actions";
    "barLabel": "Page actions";
    "hint": "Click a page to select it, Shift-click for a range";
    "selectedCount": "{count, plural, one {# page selected} other {# pages selected}}";
    "selectAll": "Select all";
    "clearSelection": "Clear selection";
  };
};

export default messages;
