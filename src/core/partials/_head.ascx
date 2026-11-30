<%--
  Included first by every layout (after _registers.ascx).
  - DNN loads skin.css (this theme's bundle, priority 15) and <layout>.css
    automatically; they are NOT included here.
  - head.js: tiny, in <head> (pagehide fix for ASP.NET AJAX). theme.js: end of form.
  - text-scale: lets mobile browsers apply the OS text size to rem (the theme
    never sets a root font-size and sizes text in rem).
  - bond:Theme: custom layer (custom/styles/custom.css, custom/scripts/custom.js),
    body classes, colour mode, Open Graph, structured data.
--%>
<dnn:META runat="server" ID="bondViewport" Name="viewport" Content="width=device-width, initial-scale=1" />
<dnn:META runat="server" ID="bondTextScale" Name="text-scale" Content="scale" />
<dnn:DnnJsInclude runat="server" FilePath="resources/js/head.js" PathNameAlias="SkinPath" ForceProvider="DnnPageHeaderProvider" Priority="1" />
<dnn:DnnJsInclude runat="server" FilePath="resources/js/theme.js" PathNameAlias="SkinPath" ForceProvider="DnnFormBottomProvider" Priority="100" />
<bond:Theme runat="server" ID="bondTheme" />
<a class="bond-skip-link" href="#bond-main"><bond:Text runat="server" Key="SkipLink" Default="Skip to main content" /></a>
