package sn.transsenegal.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Attrape les erreurs (exceptions) lancées n'importe où dans les contrôleurs et services,
 * et les transforme en réponse JSON propre et lisible pour le front, par exemple :
 *   { "status": 400, "error": "Bad Request", "message": "Ce trajet est déjà passé" }
 * Sans ce fichier, le navigateur recevrait une page d'erreur technique illisible.
 * @RestControllerAdvice = "s'applique à tous les contrôleurs REST".
 * QUI L'UTILISE : Spring, automatiquement, dès qu'une exception sort d'un contrôleur.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // Erreurs "métier" : les services font throw new RuntimeException("message clair").
    // On renvoie 400 (Bad Request) avec ce message, que le front affiche à l'utilisateur.
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntimeException(RuntimeException ex) {
        log.error("RuntimeException: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // Mauvais email ou mot de passe à la connexion : 401 avec un message volontairement
    // vague (on ne dit pas lequel des deux est faux, pour ne pas aider un pirate).
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<Map<String, Object>> handleBadCredentialsException(BadCredentialsException ex) {
        log.error("BadCredentialsException: {}", ex.getMessage());
        return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Email ou mot de passe incorrect");
    }

    // Données de formulaire invalides (annotations @NotBlank, @Email, @Size... dans les DTO).
    // On renvoie 400 avec, dans "details", le message de chaque champ en erreur,
    // ex. { "email": "Email invalide" }, pour que le front l'affiche sous le bon champ.
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationExceptions(MethodArgumentNotValidException ex) {
        Map<String, Object> errors = new HashMap<>();
        ex.getBindingResult().getAllErrors().forEach(error -> {
            String fieldName = ((FieldError) error).getField();
            String errorMessage = error.getDefaultMessage();
            errors.put(fieldName, errorMessage);
        });

        Map<String, Object> response = new HashMap<>();
        response.put("timestamp", LocalDateTime.now());
        response.put("status", HttpStatus.BAD_REQUEST.value());
        response.put("error", "Erreur de validation");
        response.put("details", errors);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
    }

    // Filet de sécurité pour toute autre erreur imprévue : 500 avec un message général.
    // Le détail technique est écrit dans les logs du serveur, pas envoyé au navigateur.
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex) {
        log.error("Exception non gérée: {}", ex.getMessage(), ex);
        return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Une erreur interne est survenue");
    }

    // Construit le JSON d'erreur commun : date, code HTTP, nom du code et message.
    private ResponseEntity<Map<String, Object>> buildErrorResponse(HttpStatus status, String message) {
        Map<String, Object> response = new HashMap<>();
        response.put("timestamp", LocalDateTime.now());
        response.put("status", status.value());
        response.put("error", status.getReasonPhrase());
        response.put("message", message);
        return ResponseEntity.status(status).body(response);
    }
}
