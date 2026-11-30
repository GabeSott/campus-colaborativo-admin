package br.edu.ifam.campusparticipativo.security;

import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class MfaService {
    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int SECRET_BYTES = 20;
    private static final int TOTP_STEP_SECONDS = 30;
    private final SecureRandom random = new SecureRandom();
    private final SecretKeySpec encryptionKey;
    private final String issuer;

    public MfaService(@Value("${app.mfa.encryption-key}") String encryptionKey,
                      @Value("${app.mfa.issuer}") String issuer) {
        if (encryptionKey == null || encryptionKey.getBytes(StandardCharsets.UTF_8).length < 32
                || encryptionKey.toLowerCase().contains("substitua")) {
            throw new IllegalStateException("MFA_ENCRYPTION_KEY deve ser aleatória e ter ao menos 32 bytes");
        }
        try {
            this.encryptionKey = new SecretKeySpec(
                    MessageDigest.getInstance("SHA-256").digest(encryptionKey.getBytes(StandardCharsets.UTF_8)), "AES");
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Não foi possível inicializar a criptografia MFA", exception);
        }
        this.issuer = issuer;
    }

    public Setup generateSetup(String email) {
        byte[] bytes = new byte[SECRET_BYTES];
        random.nextBytes(bytes);
        String secret = encodeBase32(bytes);
        String label = url(issuer + ":" + email);
        String uri = "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + url(issuer)
                + "&algorithm=SHA1&digits=6&period=30";
        return new Setup(secret, uri);
    }

    public boolean verifyEncrypted(String encryptedSecret, String code) {
        if (encryptedSecret == null || code == null || !code.matches("\\d{6}")) return false;
        return verify(decrypt(encryptedSecret), code, Instant.now());
    }

    public boolean verify(String secret, String code, Instant instant) {
        byte[] expected = code.getBytes(StandardCharsets.US_ASCII);
        long counter = instant.getEpochSecond() / TOTP_STEP_SECONDS;
        for (long current = counter - 1; current <= counter + 1; current++) {
            byte[] calculated = generateCode(secret, current).getBytes(StandardCharsets.US_ASCII);
            if (MessageDigest.isEqual(calculated, expected)) return true;
        }
        return false;
    }

    public String encrypt(String secret) {
        try {
            byte[] iv = new byte[12];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey, new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(secret.getBytes(StandardCharsets.US_ASCII));
            ByteBuffer result = ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted);
            return Base64.getEncoder().encodeToString(result.array());
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Não foi possível proteger o segredo MFA", exception);
        }
    }

    public String decrypt(String encryptedSecret) {
        try {
            byte[] value = Base64.getDecoder().decode(encryptedSecret);
            if (value.length < 29) throw new IllegalArgumentException("Segredo MFA inválido");
            byte[] iv = new byte[12];
            byte[] encrypted = new byte[value.length - iv.length];
            System.arraycopy(value, 0, iv, 0, iv.length);
            System.arraycopy(value, iv.length, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, encryptionKey, new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.US_ASCII);
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw new IllegalStateException("Não foi possível ler o segredo MFA", exception);
        }
    }

    public boolean isValidSecret(String secret) {
        try {
            return decodeBase32(secret).length >= 16;
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    private String generateCode(String secret, long counter) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(decodeBase32(secret), "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());
            int offset = hash[hash.length - 1] & 0x0f;
            int binary = ((hash[offset] & 0x7f) << 24)
                    | ((hash[offset + 1] & 0xff) << 16)
                    | ((hash[offset + 2] & 0xff) << 8)
                    | (hash[offset + 3] & 0xff);
            return String.format("%06d", binary % 1_000_000);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Não foi possível validar o código MFA", exception);
        }
    }

    private String encodeBase32(byte[] data) {
        StringBuilder result = new StringBuilder();
        int buffer = 0;
        int bitsLeft = 0;
        for (byte value : data) {
            buffer = (buffer << 8) | (value & 0xff);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                result.append(BASE32.charAt((buffer >> (bitsLeft - 5)) & 31));
                bitsLeft -= 5;
            }
        }
        if (bitsLeft > 0) result.append(BASE32.charAt((buffer << (5 - bitsLeft)) & 31));
        return result.toString();
    }

    private byte[] decodeBase32(String value) {
        String normalized = value.replace("=", "").replace(" ", "").toUpperCase();
        ByteBuffer output = ByteBuffer.allocate((normalized.length() * 5 + 7) / 8);
        int buffer = 0;
        int bitsLeft = 0;
        for (char character : normalized.toCharArray()) {
            int index = BASE32.indexOf(character);
            if (index < 0) throw new IllegalArgumentException("Base32 inválido");
            buffer = (buffer << 5) | index;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                output.put((byte) ((buffer >> (bitsLeft - 8)) & 0xff));
                bitsLeft -= 8;
            }
        }
        byte[] result = new byte[output.position()];
        output.flip();
        output.get(result);
        return result;
    }

    private String url(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20"); }
    public record Setup(String secret, String otpAuthUri) {}
}
