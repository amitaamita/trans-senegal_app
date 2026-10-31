package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Compagnie;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.ControleService;

import java.util.Map;

@RestController
@RequestMapping("/api/controle")
@RequiredArgsConstructor
public class ControleController {

    private final ControleService controleService;
    private final AuthService authService;

    @PostMapping("/scan")
    public ResponseEntity<Map<String, Object>> scannerQrCode(
            @RequestParam(required = false) String qrCode,
            @RequestBody(required = false) Map<String, Object> body) {
        String code = qrCode;
        if ((code == null || code.isBlank()) && body != null && body.containsKey("qrCode")) {
            code = String.valueOf(body.get("qrCode"));
        }
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Le code QR ou code billet est obligatoire");
        }

        Long compagnieId = null;
        try {
            Utilisateur currentUser = authService.getCurrentUser();
            if (currentUser instanceof Compagnie c) {
                compagnieId = c.getId();
            } else if (currentUser instanceof Chauffeur ch && ch.getCompagnie() != null) {
                compagnieId = ch.getCompagnie().getId();
            } else if (currentUser != null) {
                compagnieId = currentUser.getId();
            }
        } catch (Exception ignored) {
        }

        if (compagnieId == null && body != null && body.containsKey("compagnieId")) {
            try {
                compagnieId = Long.valueOf(String.valueOf(body.get("compagnieId")));
            } catch (Exception ignored) {
            }
        }

        Map<String, Object> resultat = controleService.scannerQrCode(code.trim(), compagnieId);
        return ResponseEntity.ok(resultat);
    }
}
