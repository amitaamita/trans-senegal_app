/*
 * ===== À QUOI SERT CE FICHIER =====
 * Il donne l'adresse du serveur Spring Boot à tout le frontend.
 * Le frontend appelle toujours sa propre adresse (/api, /ws), sans écrire « localhost » en dur.
 * C'est le serveur qui sert la page qui fait suivre ces appels à Spring Boot :
 *   - en développement (ng serve) : le fichier proxy.conf.json → http://localhost:8080
 *   - avec Docker : nginx (nginx.conf) → le conteneur backend
 * Ainsi la même application marche sur le PC, sur un téléphone du même Wi-Fi, et dans Docker.
 */

/** Adresse du serveur : vide = la même machine que la page (sert aussi pour le WebSocket /ws). */
export const SERVER_URL = '';

/** Adresse de l'API REST. */
export const API_URL = `${SERVER_URL}/api`;
