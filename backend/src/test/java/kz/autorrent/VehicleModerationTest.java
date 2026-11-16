package kz.autorrent;

import com.fasterxml.jackson.databind.ObjectMapper;
import kz.autorrent.dto.auth.LoginRequest;
import kz.autorrent.entity.User;
import kz.autorrent.entity.Vehicle;
import kz.autorrent.entity.enums.FuelType;
import kz.autorrent.entity.enums.Role;
import kz.autorrent.entity.enums.Transmission;
import kz.autorrent.entity.enums.VehicleCategory;
import kz.autorrent.entity.enums.VehicleStatus;
import kz.autorrent.entity.enums.VehicleType;
import kz.autorrent.repository.UserRepository;
import kz.autorrent.repository.VehicleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Модерация заявок владельцев: техника, созданная OWNER, получает статус
 * PENDING и не видна в каталоге и по прямой ссылке посторонним; админ
 * одобряет (PENDING → ACTIVE, техника сразу в общем каталоге) или
 * отклоняет (PENDING → REJECTED). Владелец одобрить свою заявку не может.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VehicleModerationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private VehicleRepository vehicleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        createUserIfMissing("mod-owner@test.kz", "Owner123!", Role.OWNER);
        createUserIfMissing("mod-admin@test.kz", "Admin123!", Role.ADMIN);
    }

    @Test
    void ownerSubmissionIsHiddenUntilAdminApproves() throws Exception {
        String ownerToken = login("mod-owner@test.kz", "Owner123!");
        String adminToken = login("mod-admin@test.kz", "Admin123!");

        // 1) Владелец публикует технику → заявка PENDING.
        MvcResult created = mockMvc.perform(post("/api/v1/vehicles")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(vehicleJson("MODTEST1")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();
        long id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // 2) В публичном каталоге заявки нет.
        mockMvc.perform(get("/api/v1/vehicles").param("brand", "Lada"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.licensePlate == 'MODTEST1')]").isEmpty());

        // 3) По прямой ссылке посторонним (гость) — 404, владелец и админ — видят.
        mockMvc.perform(get("/api/v1/vehicles/{id}", id))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/vehicles/{id}", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));
        mockMvc.perform(get("/api/v1/vehicles/{id}", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk());

        // 4) Заявка видна админу в списке PENDING (/mine?status=PENDING).
        mockMvc.perform(get("/api/v1/vehicles/mine")
                        .param("status", "PENDING")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id == " + id + ")]").exists());

        // 5) Владелец не может одобрить свою заявку — только админ.
        mockMvc.perform(patch("/api/v1/vehicles/{id}/status", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"ACTIVE\"}"))
                .andExpect(status().isForbidden());

        // 6) Админ одобряет → ACTIVE, техника появляется в общем каталоге.
        mockMvc.perform(patch("/api/v1/vehicles/{id}/status", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        mockMvc.perform(get("/api/v1/vehicles").param("brand", "Lada"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.licensePlate == 'MODTEST1')]").exists());
        mockMvc.perform(get("/api/v1/vehicles/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void adminCanRejectSubmission() throws Exception {
        String ownerToken = login("mod-owner@test.kz", "Owner123!");
        String adminToken = login("mod-admin@test.kz", "Admin123!");

        MvcResult created = mockMvc.perform(post("/api/v1/vehicles")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(vehicleJson("MODTEST2")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();
        long id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/v1/vehicles/{id}/status", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"REJECTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));

        Vehicle rejected = vehicleRepository.findById(id).orElseThrow();
        assertThat(rejected.getStatus()).isEqualTo(VehicleStatus.REJECTED);

        // Отклонённая заявка тоже скрыта от посторонних.
        mockMvc.perform(get("/api/v1/vehicles/{id}", id))
                .andExpect(status().isNotFound());

        // Владелец по-прежнему видит свою отклонённую заявку.
        mockMvc.perform(get("/api/v1/vehicles/{id}", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    void adminCreatedVehicleIsActiveImmediately() throws Exception {
        String adminToken = login("mod-admin@test.kz", "Admin123!");

        mockMvc.perform(post("/api/v1/vehicles")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(vehicleJson("MODTEST3")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.ownerId").doesNotExist());
    }

    private String vehicleJson(String plate) {
        return """
                {
                  "brand": "Lada",
                  "model": "Vesta",
                  "year": 2023,
                  "licensePlate": "%s",
                  "type": "PASSENGER",
                  "category": "ECONOMY",
                  "transmission": "MANUAL",
                  "fuelType": "PETROL",
                  "pricePerDay": 12000.00,
                  "city": "Almaty"
                }
                """.formatted(plate);
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private void createUserIfMissing(String email, String password, Role role) {
        userRepository.findByEmailIgnoreCase(email).orElseGet(() ->
                userRepository.save(User.builder()
                        .email(email)
                        .passwordHash(passwordEncoder.encode(password))
                        .firstName("Test")
                        .lastName(role.name())
                        .role(role)
                        .enabled(true)
                        .build()));
    }
}
