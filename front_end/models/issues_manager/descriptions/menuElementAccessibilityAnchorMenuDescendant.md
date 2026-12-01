# <a> element inside of a <menubar> or <menulist> element

An `<a>` element was found within a `<menubar>` or `<menulist>` element. `<a>` elements aren’t allowed in the content model of menu elements. Because of this, the menu won’t be exposed to assistive technology as a menu, and its items are reached with the Tab key instead of the arrow keys.

Use `<menuitem>` elements for the items of the menu. Menu elements aren’t for navigation menus. For site navigation, use a `<nav>` element instead.
