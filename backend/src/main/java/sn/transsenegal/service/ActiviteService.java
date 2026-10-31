package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.entity.Activite;
import sn.transsenegal.repository.ActiviteRepository;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ActiviteService {

    private final ActiviteRepository activiteRepository;

    @Transactional
    public void enregistrerActivite(String type, String message, String utilisateurEmail, String utilisateurNom) {
        Activite activite = new Activite();
        activite.setType(type);
        activite.setMessage(message);
        activite.setUtilisateurEmail(utilisateurEmail);
        activite.setUtilisateurNom(utilisateurNom);
        activiteRepository.save(activite);
        log.info("Activité enregistrée: {} - {}", type, message);
    }

    @Transactional
    public void enregistrerActivite(String type, String message) {
        enregistrerActivite(type, message, null, null);
    }

    @Transactional(readOnly = true)
    public List<Activite> getRecentesActivites() {
        return activiteRepository.findTop20ByOrderByDateCreationDesc();
    }
}
