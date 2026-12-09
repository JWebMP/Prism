package com.jwebmp.plugins.prism;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Boundary and fluency tests for the Prism components.
 */
class PrismCodeBlockEdgeCaseTest {
    @Test
    void settersReturnTheSameInstanceForChaining() {
        PrismCodeBlock<?> block = new PrismCodeBlock<>();
        assertSame(block, block.setCode("x"));
        assertSame(block, block.setLanguage(PrismLanguage.Java));
        assertSame(block, block.setLineNumbers(true));

        PrismOptions<?> options = new PrismOptions<>();
        assertSame(options, options.setLineNumbers(true));
        assertSame(options, options.setTheme(PrismTheme.Coy));
        assertSame(options, options.setLanguage(PrismLanguage.Css));
    }

    @Test
    void withoutLanguageNoLanguageClassIsRendered() {
        PrismCodeBlock<?> block = new PrismCodeBlock<>();
        block.setCode("plain text");
        String html = block.toString(true);

        assertTrue(html.contains("plain text"), html);
        assertFalse(html.contains("language-"), html);
        assertFalse(html.contains("line-numbers"), html);
    }

    @Test
    void lineNumbersDisabledDoesNotAddTheClass() {
        String html = PrismCodeBlock.of("int a;", PrismLanguage.Java).setLineNumbers(false).toString(true);
        assertFalse(html.contains("line-numbers"), html);
        assertTrue(html.contains("language-java"), html);
    }

    @Test
    void quotesAndBracesAreEscapedSoAngularDoesNotInterpolateThem() {
        String html = PrismCodeBlock.of("if (a) { s = \"x\" + 'y'; }", PrismLanguage.JavaScript).toString(true);
        assertTrue(html.contains("if (a) &#123; s = &quot;x&quot; + &#39;y&#39;; &#125;"), html);
        assertFalse(html.contains("{ s ="), html);
    }

    @Test
    void nullThemeAndLanguageClearTheOptions() {
        PrismOptions<?> options = new PrismOptions<>(PrismLanguage.Java, false);
        assertEquals("java", options.getLanguage());
        assertFalse(options.getLineNumbers());

        options.setLanguage((PrismLanguage) null);
        options.setTheme(null);
        assertNull(options.getLanguage());
        assertNull(options.getTheme());
        assertNull(new PrismOptions<>(null, true).getLanguage());
    }

    @Test
    void themeToStringIsTheCssFileNameAndImportPathIsUnderPrismjsThemes() {
        for (PrismTheme theme : PrismTheme.values()) {
            assertEquals(theme.getCssFileName(), theme.toString());
            assertEquals("prismjs/themes/" + theme.getCssFileName() + ".css", theme.getCssImportPath());
        }
    }
}
