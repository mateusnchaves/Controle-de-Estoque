package com.desafio.estoque.security;

import com.desafio.estoque.config.EstoqueProperties;
import com.desafio.estoque.domain.Papel;
import com.desafio.estoque.domain.Usuario;
import com.desafio.estoque.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cria (ou atualiza a senha de) os usuários de demonstração ao subir a aplicação.
 * As senhas vêm do ambiente (.env) e nunca ficam no repositório; sem senha, o usuário não é criado.
 */
@Component
public class UsuariosDemonstracao implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(UsuariosDemonstracao.class);

    private final UsuarioRepository usuarios;
    private final PasswordEncoder codificador;
    private final EstoqueProperties.Usuarios senhas;

    public UsuariosDemonstracao(UsuarioRepository usuarios, PasswordEncoder codificador,
                                EstoqueProperties propriedades) {
        this.usuarios = usuarios;
        this.codificador = codificador;
        this.senhas = propriedades.usuarios();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments argumentos) {
        salvar("operador", "Operador de demonstração", Papel.OPERADOR, senhas.senhaOperador());
        salvar("consulta", "Consulta de demonstração", Papel.CONSULTA, senhas.senhaConsulta());
    }

    private void salvar(String login, String nome, Papel papel, String senha) {
        if (senha == null || senha.isBlank()) {
            log.warn("Senha do usuário '{}' não definida: usuário não criado.", login);
            return;
        }
        String hash = codificador.encode(senha);
        usuarios.findByLogin(login).ifPresentOrElse(
                existente -> existente.atualizar(nome, papel, hash),
                () -> usuarios.save(new Usuario(login, nome, papel, hash)));
    }
}
