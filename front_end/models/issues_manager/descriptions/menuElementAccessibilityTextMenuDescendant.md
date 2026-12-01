# Text outside of a menu item or <legend> element inside of a <menubar> or <menulist> element

Text was found within a `<menubar>` or `<menulist>` element that isn’t inside a menu item (`<menuitem>`, `<menuitemcheckbox>`, or `<menuitemradio>`) or a `<legend>` element. Because of this, the menu won’t be exposed to assistive technology as a menu, and its items are reached with the Tab key instead of the arrow keys.

Move the text into a menu item or a `<legend>` element, or remove it.
