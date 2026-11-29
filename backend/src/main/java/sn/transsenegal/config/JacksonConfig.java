package sn.transsenegal.config;

import com.fasterxml.jackson.datatype.hibernate6.Hibernate6Module;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Jackson est la bibliothèque qui transforme les objets Java en JSON pour le navigateur.
 * Problème : avec FetchType.LAZY, Hibernate met parfois à la place d'un objet lié
 * (ex. la gare d'un trajet) un "proxy" vide, pas encore chargé. Jackson ne sait pas
 * l'écrire en JSON et planterait. Ce module Hibernate6Module règle ça :
 *  - FORCE_LAZY_LOADING : charge l'objet lié au moment de l'écrire en JSON ;
 *  - SERIALIZE_IDENTIFIER_FOR_LAZY_NOT_LOADED_OBJECTS : si l'objet n'est pas chargé,
 *    écrit au moins son id (ex. "gareDepart": { "id": 1 }).
 * QUI L'UTILISE : Spring Boot l'ajoute automatiquement à Jackson.
 */
@Configuration
public class JacksonConfig {

    @Bean
    public Hibernate6Module hibernate6Module() {
        Hibernate6Module module = new Hibernate6Module();
        module.configure(Hibernate6Module.Feature.FORCE_LAZY_LOADING, true);
        module.configure(Hibernate6Module.Feature.SERIALIZE_IDENTIFIER_FOR_LAZY_NOT_LOADED_OBJECTS, true);
        return module;
    }
}