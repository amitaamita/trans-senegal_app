package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.AuthRequest;
import sn.transsenegal.dto.AuthResponse;
import sn.transsenegal.dto.InscriptionRequest;
import sn.transsenegal.dto.ProfilRequest;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.service.AuthService;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/inscription")
    public ResponseEntity<AuthResponse> inscription(@Valid @RequestBody InscriptionRequest request) {
        AuthResponse response = authService.inscription(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/connexion")
    public ResponseEntity<AuthResponse> connexion(@Valid @RequestBody AuthRequest request) {
        AuthResponse response = authService.connexion(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    public ResponseEntity<Utilisateur> getCurrentUser() {
        Utilisateur utilisateur = authService.getCurrentUser();
        return ResponseEntity.ok(utilisateur);
    }

    @PutMapping("/me")
    public ResponseEntity<AuthResponse> updateProfil(@Valid @RequestBody ProfilRequest request) {
        return ResponseEntity.ok(authService.updateProfil(request));
    }
}
