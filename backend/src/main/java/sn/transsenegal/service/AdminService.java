package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.*;
import sn.transsenegal.enums.StatutBillet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.StatutTransaction;
import sn.transsenegal.repository.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UtilisateurRepository utilisateurRepository;
    private final TrajetRepository trajetRepository;
    private final ReservationRepository reservationRepository;
    private final BilletRepository billetRepository;
    private final TransactionRepository transactionRepository;
    private final GareRepository gareRepository;
    private final VehiculeRepository vehiculeRepository;
    private final ChauffeurRepository chauffeurRepository;
    private final CompagnieRepository compagnieRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboard() {
        Map<String, Object> dashboard = new HashMap<>();

        // User stats
        dashboard.put("totalUtilisateurs", utilisateurRepository.count());
        dashboard.put("totalPassagers", utilisateurRepository.count());

        // Trip stats
        long trajetsPlanifies = trajetRepository.countByStatut(StatutTrajet.PLANIFIE);
        long trajetsEnCours = trajetRepository.countByStatut(StatutTrajet.EN_COURS);
        long trajetsTermines = trajetRepository.countByStatut(StatutTrajet.TERMINE);
        dashboard.put("trajetsPlanifies", trajetsPlanifies);
        dashboard.put("trajetsEnCours", trajetsEnCours);
        dashboard.put("trajetsTermines", trajetsTermines);
        dashboard.put("totalTrajets", trajetRepository.count());

        // Reservation & ticket stats
        dashboard.put("totalReservations", reservationRepository.count());
        dashboard.put("billetsValides", billetRepository.countByStatut(StatutBillet.VALIDE));
        dashboard.put("billetsUtilises", billetRepository.countByStatut(StatutBillet.UTILISE));
        dashboard.put("billetsExpirees", billetRepository.countByStatut(StatutBillet.EXPIRE));
        dashboard.put("billetsAnnules", billetRepository.countByStatut(StatutBillet.ANNULE));

        // Transaction stats
        long transactionsEffectuees = transactionRepository.countByStatut(StatutTransaction.EFFECTUEE);
        long transactionsEchouees = transactionRepository.countByStatut(StatutTransaction.ECHOUEE);
        dashboard.put("transactionsEffectuees", transactionsEffectuees);
        dashboard.put("transactionsEchouees", transactionsEchouees);

        // Infrastructure
        dashboard.put("totalGares", gareRepository.count());
        dashboard.put("totalVehicules", vehiculeRepository.count());
        dashboard.put("totalChauffeurs", chauffeurRepository.count());
        dashboard.put("totalCompagnies", compagnieRepository.count());

        log.info("Dashboard stats récupérées");
        return dashboard;
    }
}