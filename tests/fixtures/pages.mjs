// Test pages: which layout, which modules in which panes (with which container),
// and per-page configuration / client layer. Rendered from the BUILT theme by
// tests/support/render.mjs, the way DNN would assemble them.
const m = (module, container = 'None', title) => ({ module, container, title });

const homePanes = {
  HeroPane: [m('hero')],
  ContentPane: [m('content')],
  FooterPane: [m('contact')],
};

export const PAGES = {
  home: { layout: 'default', title: 'Home', home: true, level: 0, panes: homePanes },
  article: { layout: 'default', title: 'Managed DNN hosting', level: 2, panes: { ContentPane: [m('article')], FooterPane: [m('contact')] } },
  sidebar: { layout: 'sidebar', title: 'Managed DNN hosting', level: 2, panes: { ContentPane: [m('article')], SidebarPane: [m('contact', 'Card', 'Contact us')] } },
  titled: { layout: 'default', title: 'Services', level: 1, panes: { HeroPane: [m('hero')], ContentPane: [m('content', 'Title', 'Our services'), m('contact', 'Card', 'Contact us')], FluidPane: [m('content', 'Title', 'Why Acme')] } },
  login: { layout: 'auth', title: 'Login', level: 1, panes: { ContentPane: [m('login')] } },
  register: { layout: 'auth', title: 'Register', level: 1, panes: { ContentPane: [m('register')] } },
  // DNN shows ?ctl=login inside the current page's layout.
  'login-inline': { layout: 'default', title: 'Login', level: 1, ctl: 'Login', panes: { ContentPane: [m('login')] } },
  // A site under construction: /login on the splash layout.
  'login-splash': { layout: 'splash', title: 'Login', level: 0, home: true, ctl: 'Login', panes: { ContentPane: [m('login', 'None')] } },
  sendpassword: { layout: 'auth', title: 'Reset password', level: 1, ctl: 'SendPassword', panes: { ContentPane: [m('sendpassword')] } },
  splash: { layout: 'splash', title: 'Coming soon', level: 0, home: true, panes: {} },
  // Variants selected through configuration (custom/config/theme.json on a site).
  'header-centered': { layout: 'default', title: 'Managed DNN hosting', level: 2, config: { header: 'centered', footer: 'simple' }, panes: { ContentPane: [m('article')] } },
  'header-minimal': { layout: 'default', title: 'Home', home: true, level: 0, config: { header: 'minimal' }, panes: homePanes },
  dark: { layout: 'default', title: 'Home', home: true, level: 0, config: { colorMode: 'dark' }, panes: homePanes },
  consent: { layout: 'default', title: 'Managed DNN hosting', level: 2, config: { consent: 'banner' }, panes: { ContentPane: [m('article')] } },
  nl: { layout: 'default', title: 'Home', home: true, level: 0, culture: 'nl-NL', panes: homePanes },
  // A client layer (tests/fixtures/custom-acme): own header variant + brand tokens.
  custom: { layout: 'default', title: 'Home', home: true, level: 0, custom: 'custom-acme', panes: homePanes },
};
