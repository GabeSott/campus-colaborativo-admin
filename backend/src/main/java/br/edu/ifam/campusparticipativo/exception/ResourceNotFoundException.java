package br.edu.ifam.campusparticipativo.exception;

public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String resource) {
        super(resource + " não encontrado(a)");
    }
}
