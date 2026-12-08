package tests;

import base.BaseTest;
import org.junit.jupiter.api.Test;
import steps.RegistrationSteps;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;

public class RegistrationsTest extends BaseTest {

    @Test
    void registrationTest() {
        String username = "register_" + UUID.randomUUID();
        String password = UUID.randomUUID().toString();
        RegistrationSteps registrationSteps = new RegistrationSteps(driver);
        registrationSteps.registration(username, password, password, username + "@example.test");

        assertTrue(
                registrationSteps.isRegistrationSuccessful(),
                "После регистрации открывается форма входа с сообщением об успехе"
        );
    }
}
