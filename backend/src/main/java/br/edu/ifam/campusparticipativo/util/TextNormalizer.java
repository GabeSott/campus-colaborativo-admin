package br.edu.ifam.campusparticipativo.util;

import br.edu.ifam.campusparticipativo.exception.BusinessException;
import java.text.Normalizer;
import java.util.Locale;

public final class TextNormalizer {
    private TextNormalizer() {}

    public static String text(String value, String field) {
        if (value == null) return null;
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFKC).trim();
        if (normalized.codePoints().anyMatch(Character::isISOControl)) {
            throw new BusinessException(field + " contém caracteres de controle inválidos");
        }
        return normalized;
    }

    public static String email(String value) {
        String normalized = text(value, "E-mail");
        return normalized == null ? null : normalized.toLowerCase(Locale.ROOT);
    }

    public static String acronym(String value) {
        String normalized = text(value, "Sigla");
        return normalized == null ? null : normalized.toUpperCase(Locale.ROOT);
    }
}
