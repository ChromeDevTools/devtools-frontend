# Interactive element inside of a <menubar> or <menulist> element

An interactive element was found within a `<menubar>` or `<menulist>` element. Interactive content, including elements with a `tabindex` or `contenteditable` attribute, isn’t allowed in the content model of menu elements. Because of this, the menu won’t be exposed to assistive technology as a menu, and its items are reached with the Tab key instead of the arrow keys.

Use `<menuitem>` elements for the items of the menu.
