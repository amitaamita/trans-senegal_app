package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sn.transsenegal.service.ReservationService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/reservations")
@RequiredArgsConstructor
public class ReservationAdminController {

    private final ReservationService reservationService;

    @PostMapping("/annuler-impayees")
    public ResponseEntity<List<Map<String, Object>>> annulerAnciennesReservationsImpayees(
            @RequestParam Long trajetId) {
        return ResponseEntity.ok(reservationService.annulerAnciennesReservationsImpayees(trajetId));
    }
}