package com.jwebmp.plugins.prism;

import com.jwebmp.core.Page;
import com.jwebmp.core.base.angular.client.annotations.typescript.TsDependency;
import com.jwebmp.core.base.angular.client.annotations.typescript.TsDevDependency;
import com.jwebmp.core.services.IPageConfigurator;
import com.jwebmp.plugins.prism.config.PrismPageConfigurator;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests the npm dependencies and page-configurator contract contributed by the Prism plugin.
 */
class PrismPageConfiguratorTest {
    @AfterEach
    void restoreEnabledFlag() {
        PrismPageConfigurator.enabled = true;
    }

    @Test
    void contributesPrismjsAndItsTypingsFromNpm() {
        Map<String, String> deps = Arrays.stream(PrismPageConfigurator.class.getAnnotationsByType(TsDependency.class))
                .collect(Collectors.toMap(TsDependency::value, TsDependency::version));
        Map<String, String> devDeps = Arrays.stream(
                        PrismPageConfigurator.class.getAnnotationsByType(TsDevDependency.class))
                .collect(Collectors.toMap(TsDevDependency::value, TsDevDependency::version));

        assertEquals(Map.of("prismjs", "^1.30.0"), deps);
        assertEquals(Map.of("@types/prismjs", "^1.26.0"), devDeps);
    }

    @Test
    void enabledFlagControlsTheConfigurator() {
        PrismPageConfigurator configurator = new PrismPageConfigurator();
        assertTrue(configurator.enabled());

        PrismPageConfigurator.enabled = false;
        assertFalse(configurator.enabled());
    }

    @Test
    void configureReturnsTheSamePageAndAddsNoMarkup() {
        Page<?> page = new Page<>();
        String before = page.toString(true);

        assertSame(page, new PrismPageConfigurator().configure(page));
        assertEquals(before, page.toString(true));
    }

    @Test
    void isRegisteredAsAnIPageConfiguratorService() throws Exception {
        String registration;
        try (var in = PrismPageConfigurator.class.getResourceAsStream(
                "/META-INF/services/com.jwebmp.core.services.IPageConfigurator")) {
            assertNotNull(in, "service registration file is missing");
            registration = new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        }
        assertTrue(registration.contains(PrismPageConfigurator.class.getName()), registration);

        var descriptor = PrismPageConfigurator.class.getModule().getDescriptor();
        if (descriptor != null) {
            assertTrue(descriptor.provides().stream()
                            .anyMatch(p -> p.service().equals(IPageConfigurator.class.getName())
                                    && p.providers().contains(PrismPageConfigurator.class.getName())),
                    "module-info must provide IPageConfigurator with PrismPageConfigurator");
        }
    }

    @Test
    void everyNonDeprecatedThemeIsShippedByPrismjs() throws Exception {
        // css files in prismjs@1.30.0/themes
        var shipped = java.util.Set.of("prism", "prism-coy", "prism-dark", "prism-funky", "prism-okaidia",
                "prism-solarizedlight", "prism-tomorrow", "prism-twilight");
        for (PrismTheme theme : PrismTheme.values()) {
            boolean deprecated = PrismTheme.class.getField(theme.name()).isAnnotationPresent(Deprecated.class);
            if (deprecated) {
                assertFalse(shipped.contains(theme.getCssFileName()),
                        theme + " is deprecated but is shipped by prismjs");
            } else {
                assertTrue(shipped.contains(theme.getCssFileName()),
                        theme + " maps to a css file that prismjs does not ship");
            }
        }
    }

    @Test
    void languageCodesAreUniqueLowercaseAndNonEmpty() {
        var codes = Arrays.stream(PrismLanguage.values()).map(PrismLanguage::getLanguageCode)
                .collect(Collectors.toList());
        assertEquals(codes.size(), codes.stream().distinct().count(), "duplicate language codes");
        for (String code : codes) {
            assertFalse(code.isBlank());
            assertEquals(code, code.toLowerCase());
        }
        var byCode = Arrays.stream(PrismLanguage.values())
                .collect(Collectors.toMap(PrismLanguage::getLanguageCode, Function.identity()));
        assertEquals(PrismLanguage.PlainText, byCode.get("plain"));
    }
}
