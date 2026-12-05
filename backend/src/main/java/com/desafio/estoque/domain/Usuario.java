package com.desafio.estoque.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String login;

    @Column(nullable = false)
    private String nome;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Papel papel;

    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;

    protected Usuario() {
        // exigido pelo JPA
    }

    public Usuario(String login, String nome, Papel papel, String senhaHash) {
        this.login = login;
        this.nome = nome;
        this.papel = papel;
        this.senhaHash = senhaHash;
    }

    /** Atualiza nome, papel e senha (usado ao recriar os usuários de demonstração). */
    public void atualizar(String nome, Papel papel, String senhaHash) {
        this.nome = nome;
        this.papel = papel;
        this.senhaHash = senhaHash;
    }

    public Long getId() { return id; }
    public String getLogin() { return login; }
    public String getNome() { return nome; }
    public Papel getPapel() { return papel; }
    public String getSenhaHash() { return senhaHash; }
}
