package br.edu.ifam.campusparticipativo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class CampusParticipativoApplication {

    public static void main(String[] args) {
        SpringApplication.run(CampusParticipativoApplication.class, args);
    }
}
