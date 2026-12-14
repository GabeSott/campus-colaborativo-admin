package br.edu.ifam.campusparticipativo.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Objects;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final SecretKey key;
    private final long expirationMinutes;
    private final String issuer;
    private final String audience;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expiration-minutes}") long expirationMinutes,
                      @Value("${app.jwt.issuer}") String issuer,
                      @Value("${app.jwt.audience}") String audience) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32
                || secret.toLowerCase().contains("substitua")) {
            throw new IllegalStateException("JWT_SECRET deve ser aleatório e ter ao menos 32 bytes");
        }
        if (expirationMinutes < 1 || expirationMinutes > 1440) throw new IllegalStateException("JWT deve expirar entre 1 minuto e 1 dia");
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMinutes = expirationMinutes;
        this.issuer = issuer;
        this.audience = audience;
    }

    public Token generate(AuthenticatedUser user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(expirationMinutes, ChronoUnit.MINUTES);
        String value = Jwts.builder()
                .subject(user.getUsername())
                .issuer(issuer)
                .id(UUID.randomUUID().toString())
                .claim("aud", audience)
                .claim("uid", user.id().toString())
                .claim("role", user.authorities().iterator().next().getAuthority())
                .claim("ver", user.tokenVersion())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(key)
                .compact();
        return new Token(value, expiresAt);
    }

    public String extractUsername(String token) { return claims(token).getSubject(); }

    public boolean isValid(String token, UserDetails user) {
        Claims claims = claims(token);
        Integer version = claims.get("ver", Integer.class);
        return claims.getSubject().equalsIgnoreCase(user.getUsername())
                && Objects.equals(claims.getIssuer(), issuer)
                && claims.getAudience() != null && claims.getAudience().contains(audience)
                && Objects.equals(version, ((AuthenticatedUser) user).tokenVersion())
                && claims.getExpiration().after(new Date());
    }

    private Claims claims(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    public record Token(String value, Instant expiresAt) {}
}
