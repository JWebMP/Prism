package com.jwebmp.plugins.prism;

import com.jwebmp.core.Page;
import com.jwebmp.core.base.angular.client.annotations.typescript.TsDependency;
import com.jwebmp.plugins.prism.config.PrismPageConfigurator;
import com.jwebmp.testing.BrowserFixture;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Writes the pages the headless-browser specs in {@code src/test/browser} drive in Chrome (run them with
 * {@code node ../../testlib/browser/run.mjs .} after this test). The code blocks are rendered by the real
 * {@link PrismCodeBlock} on a real {@link Page}. The plugin registers no script of its own: the Angular app (or the
 * Markdown plugin) imports Prism, so the pages load Prism core from the package the plugin's {@code @TsDependency}
 * declares, with the autoloader plugin standing in for the grammar imports an app adds.
 */
class PrismBrowserFixtureTest {

    private static final String PRISM = "node_modules/prismjs/";

    private static Map<String, String> declaredDependencies() {
        Map<String, String> needed = new TreeMap<>();
        for (TsDependency d : PrismPageConfigurator.class.getAnnotationsByType(TsDependency.class)) {
            needed.put(d.value(), d.version());
        }
        assertTrue(needed.containsKey("prismjs"), "the configurator must declare prismjs");
        return needed;
    }

    private static PrismCodeBlock<?> block(String id, String code, PrismLanguage language) {
        PrismCodeBlock<?> block = new PrismCodeBlock<>();
        block.setID(id);
        block.setCode(code);
        block.setLanguage(language);
        return block;
    }

    /** The page as the server serves it, with the head tags first so Prism is present when the document finishes loading. */
    private static String served(List<String> scripts, List<String> styles, PrismCodeBlock<?>... blocks) {
        Page<?> page = new Page<>();
        page.getOptions().setDynamicRender(false);
        for (PrismCodeBlock<?> block : blocks) {
            page.getBody().add(block);
        }
        StringBuilder head = new StringBuilder();
        for (String css : styles) {
            head.append("<link rel=\"stylesheet\" href=\"/").append(css).append("\">\n");
        }
        for (String js : scripts) {
            head.append("<script src=\"/").append(js).append("\"></script>\n");
        }
        String html = page.toString(true);
        assertTrue(html.contains("<html>") && html.contains("</body>"), html);
        return html.replaceFirst("<html>", "<html><head>" + java.util.regex.Matcher.quoteReplacement(head.toString()) + "</head>");
    }

    private static List<String> coreScripts() {
        return List.of(PRISM + "prism.js",
                PRISM + "plugins/line-numbers/prism-line-numbers.js",
                PRISM + "plugins/autoloader/prism-autoloader.js");
    }

    @Test
    @DisplayName("Blocks: highlighted, line numbers, empty, no language, hostile and very large code")
    void blocksFixture() {
        PrismCodeBlock<?> lines = PrismCodeBlock.withLineNumbers("SELECT 1;\nSELECT 2;\nSELECT 3;", PrismLanguage.Sql);
        lines.setID("lines");
        String html = served(coreScripts(), List.of(PRISM + "themes/prism.css", PRISM + "plugins/line-numbers/prism-line-numbers.css"),
                block("js", "const units = 12; // note\nif (units > 3) { run('x'); }", PrismLanguage.JavaScript),
                block("java", "class A { int x = 1; }", PrismLanguage.Java),
                lines,
                block("empty", "", PrismLanguage.Java),
                block("nolang", "const a = 1;", null),
                block("plain", "const a = 1;", PrismLanguage.PlainText),
                block("hostile", "</code></pre><script>window.__prismXss = 1</script><img src=x onerror=\"window.__prismXss = 2\">", PrismLanguage.Markup),
                block("hostilejs", "var s = '</code><script>window.__prismXss = 3</script>';", PrismLanguage.JavaScript),
                block("big", "int v = 0;\n".repeat(3000), PrismLanguage.Java));
        assertTrue(html.contains("class=\"line-numbers\""), html);
        BrowserFixture.write("prism-blocks", html, declaredDependencies());
    }

    @Test
    @DisplayName("One block per language the enum offers")
    void languagesFixture() {
        List<PrismCodeBlock<?>> blocks = new ArrayList<>();
        for (PrismLanguage language : PrismLanguage.values()) {
            blocks.add(block("lang-" + language.getLanguageCode(), "x", language));
        }
        BrowserFixture.write("prism-languages",
                served(coreScripts(), List.of(PRISM + "themes/prism.css"), blocks.toArray(new PrismCodeBlock<?>[0])),
                declaredDependencies());
    }

    @Test
    @DisplayName("Every theme stylesheet the enum offers")
    void themesFixture() {
        List<String> styles = new ArrayList<>();
        for (PrismTheme theme : PrismTheme.values()) {
            styles.add(PRISM + theme.getCssImportPath().substring("prismjs/".length()));
        }
        BrowserFixture.write("prism-themes",
                served(List.of(PRISM + "prism.js"), styles, block("t", "const a = 1;", PrismLanguage.JavaScript)),
                declaredDependencies());
    }
}
