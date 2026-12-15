<?php
///////////////////////////////////////////////////////////////////////////
//                                                                       //
// Moodle configuration file - EXAMPLE                                   //
//                                                                       //
// This is a template file. Rename it to "config.php" and place it in    //
// the Moodle root directory (/var/www/html/ava/).                      //
//                                                                       //
///////////////////////////////////////////////////////////////////////////
unset($CFG);
global $CFG;
$CFG = new stdClass();

//=========================================================================
// 1. DATABASE SETUP
//=========================================================================
$CFG->dbtype    = 'pgsql';      // 'pgsql', 'mariadb', 'mysqli', 'auroramysql', 'sqlsrv' or 'oci'
$CFG->dblibrary = 'native';
$CFG->dbhost    = 'localhost';
$CFG->dbname    = 'moodle';
$CFG->dbuser    = 'username';
$CFG->dbpass    = 'password';
$CFG->prefix    = 'mdl_';
$CFG->dboptions = array(
    'dbpersist' => false,
    'dbsocket'  => false,
    'dbport'    => '',
    'dbhandlesoptions' => false,
);

//=========================================================================
// 2. WEB SITE LOCATION
//=========================================================================
$CFG->wwwroot   = 'http://your-domain.com/ava';

//=========================================================================
// 3. DATA FILES LOCATION
//=========================================================================
$CFG->dataroot  = '/var/www/moodledata';

//=========================================================================
// 4. DATA FILES PERMISSIONS
//=========================================================================
$CFG->directorypermissions = 0777;

//=========================================================================
// 5. ADMIN DIRECTORY LOCATION
//=========================================================================
$CFG->admin = 'admin';

require_once(__DIR__ . '/lib/setup.php');
