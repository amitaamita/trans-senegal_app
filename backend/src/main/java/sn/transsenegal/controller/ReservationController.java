package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.ReservationDTO;
import sn.transsenegal.dto.ReservationDetailDTO;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.ReservationService;
import sn.transsenegal.security.JwtUtils;
import sn.transsenegal.repository.UtilisateurRepository;

import java.util.List;

@RestController
@RequestMapping("/api/reservations")
@RequiredArgsConstructor
public class ReservationController {

    private final ReservationService reservationService;
    private final ReservationRepository reservationRepository;
    private final AuthService authService;
    private final JwtUtils jwtUtils;
    private final UserDetailsService userDetailsService;
    private final UtilisateurRepository utilisateurRepository;

    @GetMapping
    public ResponseEntity<List<Reservation>> getAllReservations(@RequestParam(defaultValue = "20") int size) {
        List<Reservation> reservations = reservationRepository.findAll(PageRequest.of(0, size)).getContent();
        return ResponseEntity.ok(reservations);
    }

    @PostMapping
    public ResponseEntity<Reservation> creerReservation(@Valid @RequestBody ReservationDTO dto) {
        Utilisateur currentUser = authService.getCurrentUser();
        Reservation reservation = reservationService.creer(dto, currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(reservation);
    }

    @GetMapping("/historique")
    public ResponseEntity<List<Reservation>> getHistorique() {
        Utilisateur currentUser = authService.getCurrentUser();
        List<Reservation> historique = reservationService.getHistorique(currentUser.getId());
        return ResponseEntity.ok(historique);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ReservationDetailDTO> getReservation(@PathVariable Long id) {
        ReservationDetailDTO reservation = reservationService.getReservationDetailById(id);
        return ResponseEntity.ok(reservation);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> annulerReservationProvisoire(@PathVariable Long id) {
        Utilisateur currentUser = authService.getCurrentUser();
        reservationService.annulerReservationProvisoire(id, currentUser.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{id}/abandon", consumes = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<Void> abandonnerReservationAvantFermeture(
            @PathVariable Long id, @RequestBody String token) {
        try {
            String email = jwtUtils.extractUsername(token.trim());
            UserDetails userDetails = userDetailsService.loadUserByUsername(email);
            if (!jwtUtils.validateToken(token.trim(), userDetails)) {
                return ResponseEntity.noContent().build();
            }
            utilisateurRepository.findByEmail(email)
                    .ifPresent(user -> reservationService.annulerReservationProvisoire(id, user.getId()));
        } catch (RuntimeException ignored) {
            // Closing the browser is best-effort; the server expiry remains the fallback.
        }
        return ResponseEntity.noContent().build();
    }
}